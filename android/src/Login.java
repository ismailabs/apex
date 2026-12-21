package my.ismailstudio.apexgp.playtest;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

// A Supabase HTTPS authorization request opens in the user's browser. Only the
// short-lived Supabase code comes back here. The SDK holds the PKCE verifier.
final class Login {
    interface Events {
        void launch(Login login, String url);
        void finish(Login login, String json);
    }
    private static final String ENDPOINT = "https://risraghcgwcokqqrqkkx.supabase.co/auth/v1/authorize";
    private static final String FAILED = "{\"error\":\"Google sign-in did not complete. Please retry.\"}";
    private final ScheduledExecutorService workers = Executors.newScheduledThreadPool(3);
    private final AtomicBoolean finished = new AtomicBoolean();
    private final Events events;
    private final String challenge;
    private String path, host;
    private ServerSocket ipv4, ipv6;

    Login(String challenge, Events events) {
        this.challenge = challenge;
        this.events = events;
    }

    void start() {
        workers.schedule(() -> finish("{\"error\":\"Sign-in timed out. Please retry.\"}"), 180, TimeUnit.SECONDS);
        workers.execute(this::open);
    }

    private synchronized void open() {
        if (finished.get()) return;
        try {
            if (challenge == null || !challenge.matches("[A-Za-z0-9_-]{43}")) { finish(FAILED); return; }
            byte[] random = new byte[24];
            new SecureRandom().nextBytes(random);
            path = "/apexgp/" + Base64.getUrlEncoder().withoutPadding().encodeToString(random);
            ipv4 = new ServerSocket(0, 5, InetAddress.getByName("127.0.0.1"));
            int port = ipv4.getLocalPort();
            host = "localhost:" + port;
            // Do not proceed if another application owns either loopback port.
            ipv6 = new ServerSocket(port, 5, InetAddress.getByName("::1"));
            workers.execute(() -> listen(ipv4));
            workers.execute(() -> listen(ipv6));
            String redirect = URLEncoder.encode("http://" + host + path, "UTF-8");
            events.launch(this, ENDPOINT + "?provider=google&redirect_to=" + redirect
                + "&code_challenge_method=s256&code_challenge=" + challenge);
        } catch (IOException | RuntimeException e) { finish(FAILED); }
    }

    private void listen(ServerSocket server) {
        while (!finished.get()) {
            try (Socket socket = server.accept()) {
                socket.setSoTimeout(2500);
                handle(socket);
            } catch (IOException ignored) {
                if (server.isClosed()) return;
            }
        }
    }

    private void handle(Socket socket) throws IOException {
        InputStream in = new BufferedInputStream(socket.getInputStream());
        StringBuilder buf = new StringBuilder();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(4);
        while (buf.length() < 16384 && System.nanoTime() < deadline) {
            int b = in.read();
            if (b < 0) return;
            buf.append((char)b);
            if (b == '\n' && buf.length() >= 4 && buf.substring(buf.length()-4).equals("\r\n\r\n")) break;
        }
        if (!buf.toString().endsWith("\r\n\r\n")) return;
        String[] lines = buf.toString().split("\r\n");
        String[] request = lines[0].split(" ");
        if (request.length != 3 || !"GET".equals(request[0]) || !request[1].startsWith(path + "?")) {
            reply(socket, "404 Not Found", "Not found."); return;
        }
        int hosts = 0;
        for (String header : lines) {
            if (header.regionMatches(true, 0, "Host:", 0, 5)) {
                if (!host.equalsIgnoreCase(header.substring(5).trim())) return;
                hosts++;
            }
        }
        if (hosts != 1 || finished.get()) return;
        String code = null;
        for (String param : request[1].substring(path.length()+1).split("&")) {
            if (param.startsWith("error=") || param.startsWith("error_code=")) {
                reply(socket, "200 OK", "Sign-in was cancelled or failed. Return to ApexGP to retry.");
                finish(FAILED); return;
            }
            if (param.startsWith("code=")) {
                if (code != null) { reply(socket, "400 Bad Request", "Invalid code."); return; }
                code = param.substring(5);
            }
        }
        if (code == null || !code.matches("[A-Za-z0-9_-]{16,256}")) {
            reply(socket, "400 Bad Request", "Invalid response."); return;
        }
        reply(socket, "200 OK", "Return to ApexGP to finish signing in. You may close this tab.");
        finish("{\"code\":\"" + code + "\"}");
    }

    private static void reply(Socket socket, String status, String body) throws IOException {
        String response = "HTTP/1.1 " + status + "\r\nContent-Type: text/plain; charset=utf-8\r\n"
            + "Cache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; frame-ancestors 'none'\r\n"
            + "Referrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: " + body.length() + "\r\n\r\n" + body;
        socket.getOutputStream().write(response.getBytes(StandardCharsets.US_ASCII));
    }

    void cancel() { finish("{\"error\":\"Sign-in cancelled.\"}"); }
    private synchronized void finish(String json) {
        if (!finished.compareAndSet(false, true)) return;
        try { if (ipv4 != null) ipv4.close(); } catch (IOException ignored) {}
        try { if (ipv6 != null) ipv6.close(); } catch (IOException ignored) {}
        workers.shutdownNow();
        events.finish(this, json);
    }
}
