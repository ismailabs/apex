import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.List;

// A local sideload test key only. Never use this for the public application.
public class SignTest {
    public static void main(String[] args) throws Exception {
        char[] password = System.getenv("APEX_TEST_KEY_PASS").toCharArray();
        KeyStore key = KeyStore.getInstance("PKCS12");
        try (InputStream input = new FileInputStream(args[0])) { key.load(input, password); }
        X509Certificate certificate = (X509Certificate)key.getCertificate("playtest");
        ApkSigner.SignerConfig signer = new ApkSigner.SignerConfig.Builder("APEXTEST",
            (PrivateKey)key.getKey("playtest", password), List.of(certificate)).build();
        File apk = new File(args[2]);
        new ApkSigner.Builder(List.of(signer))
            .setInputApk(new File(args[1])).setOutputApk(apk)
            .setAlignmentPreserved(false).setV1SigningEnabled(false)
            .setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false)
            .build().sign();
        ApkVerifier.Result result = new ApkVerifier.Builder(apk).build().verify();
        if (!result.isVerified() || !result.isVerifiedUsingV2Scheme() || !result.isVerifiedUsingV3Scheme()
            || !result.getSignerCertificates().equals(List.of(certificate)))
            throw new IllegalStateException("APK verification failed " + result.getAllErrors());
        System.out.println("APK signatures verified (v2 and v3) " + certificate.getSubjectX500Principal());
    }
}
