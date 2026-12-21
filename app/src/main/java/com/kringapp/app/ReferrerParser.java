package com.kringapp.app;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * vc13: turns the Google Play install referrer (whatever was in &referrer= of the store link, e.g.
 * "ref=k00019&utm_source=invite") into extra query keys on the app's first launch URL, so an invite code
 * survives a Play install. Only a short allow-list of keys gets through, each with a strict pattern.
 * Pure Java (no Android classes) so it can be unit-tested on any JVM.
 */
public final class ReferrerParser {
    private ReferrerParser() {}

    static final int MAX_RAW = 512;
    // Same rule the web app uses to store a recruiter code (src/v8/v5Live.ts ATTR, kr8_ref): letters, digits, _ and -, 3..40.
    static final Pattern REF = Pattern.compile("^[A-Za-z0-9_-]{3,40}$");
    // Channel code (?src=, hostel cards / ads): same rule as the web app, 2..40.
    static final Pattern SRC = Pattern.compile("^[A-Za-z0-9_-]{2,40}$");
    static final Pattern UTM = Pattern.compile("^[A-Za-z0-9._-]{1,40}$");

    /** Allowed keys from the referrer, validated, in a fixed order. Empty map when nothing usable. */
    public static Map<String, String> parse(String raw) {
        Map<String, String> out = new LinkedHashMap<>();
        if (raw == null) return out;
        String s = raw.trim();
        if (s.isEmpty() || s.length() > MAX_RAW) return out;
        // Link built with the whole referrer encoded twice ("ref%3Dabc%26...") arrives still encoded: decode once more.
        if (s.indexOf('=') < 0 && s.toLowerCase().contains("%3d")) {
            s = decode(s);
            if (s == null) return out;
        }
        String ref = null, join = null, src = null, medium = null, campaign = null, source = null;
        for (String pair : s.split("&")) {
            int eq = pair.indexOf('=');
            if (eq <= 0) continue;
            String k = decode(pair.substring(0, eq));
            String v = decode(pair.substring(eq + 1));
            if (k == null || v == null) continue;
            v = v.trim();
            switch (k) {
                case "ref":          if (ref == null && REF.matcher(v).matches()) ref = v; break;
                case "join":         if (join == null && "1".equals(v)) join = v; break;
                case "src":          if (src == null && SRC.matcher(v).matches()) src = v; break;
                case "utm_source":   if (source == null && UTM.matcher(v).matches()) source = v; break;
                case "utm_medium":   if (medium == null && UTM.matcher(v).matches()) medium = v; break;
                case "utm_campaign": if (campaign == null && UTM.matcher(v).matches()) campaign = v; break;
                default: break;      // anything else is dropped
            }
        }
        if (ref != null) out.put("ref", ref);
        if (join != null) out.put("join", join);
        if (src != null) out.put("src", src);
        if (medium != null) out.put("utm_medium", medium);
        if (campaign != null) out.put("utm_campaign", campaign);
        // utm_source stays "twa" (the web app uses it to know it runs inside the Android app, src/v8/playApp.ts);
        // the store link's own source is kept as utm_content=play_<source>.
        if (source != null) out.put("utm_content", "play_" + source);
        return out;
    }

    /**
     * The launch URL with the allowed referrer keys appended. A key already in the URL is never replaced
     * (a deep link's own ?ref= wins). Returns base unchanged when there is nothing to add.
     */
    public static String merge(String base, String raw) {
        Map<String, String> add = parse(raw);
        if (base == null || add.isEmpty()) return base;
        String frag = "";
        int hash = base.indexOf('#');
        String head = base;
        if (hash >= 0) { frag = base.substring(hash); head = base.substring(0, hash); }
        int q = head.indexOf('?');
        String query = q >= 0 ? head.substring(q + 1) : "";
        StringBuilder sb = new StringBuilder(head);
        boolean hasQuery = q >= 0;
        for (Map.Entry<String, String> e : add.entrySet()) {
            if (hasKey(query, e.getKey())) continue;
            if (!hasQuery) { sb.append('?'); hasQuery = true; }
            else if (sb.charAt(sb.length() - 1) != '?' && sb.charAt(sb.length() - 1) != '&') sb.append('&');
            sb.append(e.getKey()).append('=').append(encode(e.getValue()));
        }
        return sb.append(frag).toString();
    }

    private static boolean hasKey(String query, String key) {
        if (query.isEmpty()) return false;
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            String k = eq >= 0 ? pair.substring(0, eq) : pair;
            if (key.equals(k)) return true;
        }
        return false;
    }

    private static String decode(String s) {
        try { return URLDecoder.decode(s, "UTF-8"); }
        catch (UnsupportedEncodingException | IllegalArgumentException e) { return null; }
    }

    private static String encode(String s) {
        try { return URLEncoder.encode(s, "UTF-8"); }
        catch (UnsupportedEncodingException e) { return ""; }
    }
}
