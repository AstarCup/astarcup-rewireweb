/**
 * MD5 digest (RFC 1321) of `data`, returned as a 32-character lowercase hex
 * string. Known-good vectors: md5(b"") === "d41d8cd98f00b204e9800998ecf8427e",
 * md5(b"abc") === "900150983cd24fb0d6963f7d28e17f72".
 */
export declare function md5(data: Uint8Array): string;
