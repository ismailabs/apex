package my.ismailstudio.apexgp.playtest;

import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

public class LoginTest implements Login.Events {
    private final CompletableFuture<String> opened = new CompletableFuture<>();
    private final CompletableFuture<String> result = new CompletableFuture<>();
    public void launch(Login source, String url) { opened.complete(url); }
    public void finish(Login source, String json) { result.complete(json); }
    static String check(String url, int status) throws Exception {
        HttpURLConnection http = (HttpURLConnection) new URL(url).openConnection(Proxy.NO_PROXY);
        http.setReadTimeout(4000);
        http.setConnectTimeout(3000);
        if (http.getResponseCode() != status) throw new AssertionError("Unexpected response");
        String text = status == 200 ? new String(http.getInputStream().readAllBytes(), StandardCharsets.UTF_8) : "";
        http.disconnect();
        return text;
    }
    public static void main(String[] args) throws Exception {
        for (String mode : new String[]{"success", "cancel", "deny", "invalid"}) {
            LoginTest events = new LoginTest();
            Login login = new Login(mode.equals("invalid") ? "bad" : "a".repeat(43), events);
            login.start();
            try {
                if (!mode.equals("invalid")) {
                    String auth = events.opened.get(6, TimeUnit.SECONDS);
                    assert auth.startsWith("https://risraghcgwcokqqrqkkx.supabase.co/auth/v1/authorize?provider=google&");
                    assert auth.contains("code_challenge_method=s256");
                    String callback = URLDecoder.decode(auth.split("redirect_to=")[1].split("&")[0],"UTF-8");
                    assert callback.matches("http://localhost:[0-9]+/apexgp/[A-Za-z0-9_-]{32}");
                    check(callback + "/wrong?code=bad",404);
                    check(callback + "?code=bad",400);
                    check(callback + "?code=bad&code=bad",400);
                    if (mode.equals("cancel")) login.cancel();
                    if (mode.equals("deny")) check(callback + "?error=access_denied",200);
                    if (mode.equals("success")) {
                        String code = java.util.UUID.randomUUID().toString();
                        String body = check(callback + "?code=" + code,200);
                        assert !body.contains(code);
                        assert events.result.get(5,TimeUnit.SECONDS).equals("{\"code\":\"" + code + "\"}");
                        try { check(callback + "?code=" + code,200); throw new AssertionError("Listener remained open"); }
                        catch (ConnectException expected) {}
                    }
                }
                if (!mode.equals("success")) assert events.result.get(5,TimeUnit.SECONDS).contains("error");
                System.out.println("PASS " + mode);
            } finally { login.cancel(); }
        }
    }
}
