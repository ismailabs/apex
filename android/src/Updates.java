package my.ismailstudio.apexgp.playtest;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.*;
import android.net.Uri;
import android.provider.Settings;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.function.Consumer;
import javax.net.ssl.HttpsURLConnection;

// Only this origin can approve a release. Never accept a download URL from JS or JSON.
final class Updates {
    private static final String FEED = "https://apex.ismailstudio.my/version.json";
    private final Activity app;
    private boolean busy;
    private String offered;

    Updates(Activity activity) { app = activity; }

    private static InputStream open(String url, boolean redirects) throws Exception {
        for (int n=0; n<5; n++) {
            URL address = new URL(url);
            if (!"https".equals(address.getProtocol()) || !(address.getHost().equals("github.com")
                    || address.getHost().equals("release-assets.githubusercontent.com")
                    || address.getHost().equals("apex.ismailstudio.my"))) throw new IOException();
            HttpsURLConnection c = (HttpsURLConnection)address.openConnection();
            c.setUseCaches(false);
            c.setConnectTimeout(4000);
            c.setReadTimeout(redirects ? 15000 : 4000);
            c.setInstanceFollowRedirects(false);
            int status = c.getResponseCode();
            if (status == 200) return c.getInputStream();
            String location = c.getHeaderField("Location");
            c.disconnect();
            if (!redirects || status<300 || status>=400 || location==null) throw new IOException();
            url = location;
        }
        throw new IOException();
    }

    private static JSONObject read() throws Exception {
        try (InputStream in = open(FEED,false); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] block = new byte[4096];
            int count;
            while ((count=in.read(block))!=-1) {
                if (out.size()+count>32768) throw new IOException();
                out.write(block,0,count);
            }
            return new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
        }
    }

    private void download(JSONObject m, String version) throws Exception {
        if (!m.getBoolean("approved") || !version.equals(m.getString("version"))
                || !version.matches("[0-9]{1,6}(\\.[0-9]{1,6}){2}")) throw new IOException();
        JSONObject assets = m.getJSONObject("assets");
        for (String target : new String[]{"android","windows","macos-arm64","macos-x64"}) {
            JSONObject asset = assets.getJSONObject(target);
            if (asset.getLong("size")<1 || asset.getLong("size")>536870912 ||
                !asset.getString("sha512").matches("[A-Za-z0-9+/]{85}[AQgw]==")) throw new IOException();
        }
        JSONObject apk = assets.getJSONObject("android");
        long remaining = apk.getLong("size");
        String url = "https://github.com/ismailabs/apex/releases/download/v"+version+"/ApexGP-Android-"+version+".apk";
        File temp = new File(app.getCacheDir(),"incoming.apk");
        MessageDigest digest = MessageDigest.getInstance("SHA-512");
        try (InputStream in = open(url,true); OutputStream out = new FileOutputStream(temp)) {
            byte[] block = new byte[32768];
            int count;
            while ((count=in.read(block))!=-1) {
                if ((remaining-=count)<0) throw new IOException();
                digest.update(block,0,count);
                out.write(block,0,count);
            }
        }
        if (remaining!=0 || !Base64.encodeToString(digest.digest(),Base64.NO_WRAP).equals(apk.getString("sha512")))
            throw new IOException();
        PackageManager pm = app.getPackageManager();
        PackageInfo next = pm.getPackageArchiveInfo(temp.getPath(), PackageManager.GET_SIGNATURES);
        PackageInfo current = pm.getPackageInfo(app.getPackageName(), PackageManager.GET_SIGNATURES);
        if (next==null || !app.getPackageName().equals(next.packageName) || next.versionCode<=current.versionCode
                || !version.equals(next.versionName) || next.signatures==null || next.signatures.length==0
                || !Arrays.equals(next.signatures,current.signatures)) throw new IOException();
        if (!temp.renameTo(new File(app.getCacheDir(),"update.apk"))) throw new IOException();
    }

    void request(String command, Consumer<String> reply) {
        boolean check = command.equals("check");
        String version = check ? null : command.substring("install:".length());
        if (busy || (!check && !version.equals(offered))) { reply.accept("null"); return; }
        if (!check && !app.getPackageManager().canRequestPackageInstalls()) {
            try {
                app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:"+app.getPackageName())));
            } catch (RuntimeException ignored) {}
            reply.accept("false");
            return;
        }
        busy=true;
        new Thread(() -> {
            try {
                JSONObject m = read();
                if (!check) download(m,version);
                app.runOnUiThread(() -> {
                    busy=false;
                    if (app.isDestroyed() || app.isFinishing()) return;
                    if (check) {
                        offered=m.optBoolean("approved") ? m.optString("version") : null;
                        reply.accept(m.toString());
                        return;
                    }
                    if (app.hasWindowFocus()) {
                        try {
                            Uri uri=Uri.parse("content://"+app.getPackageName()+".updates/update.apk");
                            app.startActivity(new Intent(Intent.ACTION_VIEW)
                                .setDataAndType(uri,"application/vnd.android.package-archive")
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                            reply.accept("true");
                            return;
                        } catch (RuntimeException ignored) {}
                    }
                    reply.accept("false");
                });
            } catch (Exception e) {
                app.runOnUiThread(() -> { busy=false; offered=null; reply.accept("null"); });
            }
        },"apex-update").start();
    }
}
