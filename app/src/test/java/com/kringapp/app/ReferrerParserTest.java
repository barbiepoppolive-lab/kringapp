package com.kringapp.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Map;
import org.junit.Test;

public class ReferrerParserTest {
    static final String BASE = "https://kringapp.com/app/?utm_source=twa";

    @Test public void goodInvite() {
        assertEquals(BASE + "&ref=k00019&utm_content=play_invite",
                ReferrerParser.merge(BASE, "ref=k00019&utm_source=invite"));
    }
    @Test public void joinMediumCampaign() {
        assertEquals(BASE + "&ref=otop_oc&join=1&utm_medium=line&utm_campaign=dec26",
                ReferrerParser.merge(BASE, "ref=otop_oc&join=1&utm_medium=line&utm_campaign=dec26"));
    }
    @Test public void doubleEncodedWhole() {
        assertEquals(BASE + "&ref=pich&utm_content=play_site",
                ReferrerParser.merge(BASE, "ref%3Dpich%26utm_source%3Dsite"));
    }
    @Test public void organicPlayInstall() {
        // What Play sends for an install from a store search, with no invite.
        assertEquals(BASE + "&utm_medium=organic&utm_content=play_google-play",
                ReferrerParser.merge(BASE, "utm_source=google-play&utm_medium=organic"));
    }
    @Test public void badCodesDropped() {
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=../x"));
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=ab"));                       // too short
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=k0001<script>"));
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=a%26join%3D1"));           // "a&join=1" smuggled in one value
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=" + "a".repeat(41)));
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=k%E0%B9%91%E0%B9%92%E0%B9%93"));   // Thai digits
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=k00019%0Aevil"));
        assertEquals(BASE, ReferrerParser.merge(BASE, "join=true"));
        assertEquals(BASE, ReferrerParser.merge(BASE, "utm_campaign=a b"));
    }
    @Test public void injectionAndExtraKeysDropped() {
        assertEquals(BASE + "&ref=k00184",
                ReferrerParser.merge(BASE, "ref=k00184&redirect=https://evil.example&next=/admin&utm_source=a/b&__proto__=x&javascript=alert(1)"));
        // utm_source can never replace twa
        assertTrue(ReferrerParser.merge(BASE, "utm_source=play").startsWith(BASE));
        assertEquals(1, ReferrerParser.merge(BASE, "utm_source=play").split("utm_source=", -1).length - 1);
    }
    @Test public void firstValueWins() {
        assertEquals(BASE + "&ref=k00019", ReferrerParser.merge(BASE, "ref=k00019&ref=k99999"));
        assertEquals(BASE + "&ref=k00019", ReferrerParser.merge(BASE, "ref=../x&ref=k00019"));
    }
    @Test public void emptyAndJunk() {
        assertEquals(BASE, ReferrerParser.merge(BASE, null));
        assertEquals(BASE, ReferrerParser.merge(BASE, ""));
        assertEquals(BASE, ReferrerParser.merge(BASE, "   "));
        assertEquals(BASE, ReferrerParser.merge(BASE, "&&&=="));
        assertEquals(BASE, ReferrerParser.merge(BASE, "%E0%A4%ZZ=1"));
        assertEquals(BASE, ReferrerParser.merge(BASE, "ref=k00019&" + "x".repeat(600)));   // over the length cap
        assertTrue(ReferrerParser.parse("not a referrer").isEmpty());
    }
    @Test public void existingKeyInUrlWins() {
        String deep = "https://kringapp.com/app/?ref=k00001&utm_source=twa#feed";
        assertEquals("https://kringapp.com/app/?ref=k00001&utm_source=twa&join=1#feed",
                ReferrerParser.merge(deep, "ref=k00019&join=1"));
    }
    @Test public void baseWithoutQuery() {
        assertEquals("https://kringapp.com/app/?ref=k00019", ReferrerParser.merge("https://kringapp.com/app/", "ref=k00019"));
    }
    @Test public void parseOrder() {
        Map<String, String> m = ReferrerParser.parse("utm_campaign=c&src=hostel1&join=1&ref=Nut_01");
        assertEquals("[ref, join, src, utm_campaign]", m.keySet().toString());
    }
}
