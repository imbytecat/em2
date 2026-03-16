// Reproduces the frontend JSEncrypt RSA-PKCS1-v1_5 encryption from login.html doEncrypt()
import forge from "node-forge";

const EM2_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxcSr8fFG0HGVmwgswivc" +
  "0MN8T0IftweckM/f3C9KlgS0WKh1xoMVhJpIb/FClp91uhAcM7PMQgKC6Mzyx4wh" +
  "1xB1ly7XuAgisKMehEadBis4Vjwkz5+b8dh1OeYe/EToAby+WuGsvUGptAVqhPM6" +
  "J2x0CkPLVAIDIzZKx73PCzWNSe0zA6EOnVl/rIMz0CGqRalbLNzN8a1ZALpbIlLx" +
  "vvqPHgwTa+Bw8QEjaoV2LCyKftc5pZ73zqf6PGh2A2Of8IsDDp+1a1AIG3T+ogFo" +
  "L4bkmlkh+2QSM8XpvB9JE1dFsVlMx42tVVR7lWjuCNYTDvvgvRHDwDSuR25CvuHQ" +
  "RwIDAQAB";

export function encryptPassword(plaintext: string): string {
  const derBytes = forge.util.decode64(EM2_PUBLIC_KEY);
  const asn1 = forge.asn1.fromDer(derBytes);
  const publicKey = forge.pki.publicKeyFromAsn1(asn1);
  const encrypted = publicKey.encrypt(plaintext, "RSAES-PKCS1-V1_5");
  return forge.util.encode64(encrypted);
}
