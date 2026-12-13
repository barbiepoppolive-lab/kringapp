import re,sys
R='/home/claude/wt_tour7/src/v8/'
def sub(path, old, new, count=1):
    s=open(R+path,encoding='utf-8').read()
    n=s.count(old)
    if n!=count: sys.exit(f"{path}: expected {count} got {n} for: {old[:80]}")
    s=s.replace(old,new)
    open(R+path,'w',encoding='utf-8').write(s)

# ---- MeV2: Share Kring + Rate Kring rows (m7 and m3 layouts)
for lang,share,rate in [("en","Share Kring","Rate Kring"),("th","แชร์กริ๊ง!","ให้คะแนนกริ๊ง!")]:
    pass
sub('MeV2.tsx', "act: 'Activity', help: 'Help', settings: 'Settings',", "act: 'Activity', help: 'Help', shareApp: 'Share Kring', rate: 'Rate Kring', settings: 'Settings',")
sub('MeV2.tsx', "act: 'กิจกรรม', help: 'ช่วยเหลือ', settings: 'ตั้งค่า',", "act: 'กิจกรรม', help: 'ช่วยเหลือ', shareApp: 'แชร์กริ๊ง!', rate: 'ให้คะแนนกริ๊ง!', settings: 'ตั้งค่า',")
sub('MeV2.tsx', "act: '动态', help: '帮助', settings: '设置',", "act: '动态', help: '帮助', shareApp: '分享 Kring', rate: '给 Kring 评分', settings: '设置',")
sub('MeV2.tsx', "act: 'गतिविधि', help: 'मदद', settings: 'सेटिंग्स',", "act: 'गतिविधि', help: 'मदद', shareApp: 'Kring शेयर करें', rate: 'Kring को रेट करें', settings: 'सेटिंग्स',")
sub('MeV2.tsx', "act: 'アクティビティ', help: 'ヘルプ', settings: '設定',", "act: 'アクティビティ', help: 'ヘルプ', shareApp: 'Kringをシェア', rate: 'Kringを評価', settings: '設定',")
sub('MeV2.tsx', "act: '활동', help: '도움말', settings: '설정',", "act: '활동', help: '도움말', shareApp: 'Kring 공유', rate: 'Kring 평가하기', settings: '설정',")
sub('MeV2.tsx', "  /** funnel revamp (4 Dec): the next action for an active member, invite a friend for Rings */ onInvite?: () => void;",
"  /** funnel revamp (4 Dec): the next action for an active member, invite a friend for Rings */ onInvite?: () => void;\n"
"  /** 10 Dec (Play testers): \"Share Kring\" opens the same Bring-your-friends panel (my ?ref= link); \"Rate Kring\" only inside the Android app */\n"
"  onShareApp?: () => void; onRate?: () => void;")
sub('MeV2.tsx', "          {row7('meHelp', t.help, p.onHelp, <><circle cx=\"12\" cy=\"12\" r=\"9\" /><path d=\"M12 16v.01M12 8v5\" /></>)}\n",
"          {p.onShareApp ? row7('meShareApp', t.shareApp, p.onShareApp, <><circle cx=\"18\" cy=\"5\" r=\"2.5\" /><circle cx=\"6\" cy=\"12\" r=\"2.5\" /><circle cx=\"18\" cy=\"19\" r=\"2.5\" /><path d=\"M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4\" /></>) : null}\n"
"          {p.onRate ? row7('meRate', t.rate, p.onRate, <path d=\"M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z\" />) : null}\n"
"          {row7('meHelp', t.help, p.onHelp, <><circle cx=\"12\" cy=\"12\" r=\"9\" /><path d=\"M12 16v.01M12 8v5\" /></>)}\n")
sub('MeV2.tsx', "        {row('meHelp', t.help, p.onHelp)}\n      </nav>",
"        {p.onShareApp ? row('meShareApp', t.shareApp, p.onShareApp) : null}\n        {p.onRate ? row('meRate', t.rate, p.onRate) : null}\n        {row('meHelp', t.help, p.onHelp)}\n      </nav>")

# ---- strings (Thai) for L()
sub('v5Strings.ts', "    'Press Back again to exit': 'กดย้อนกลับอีกครั้งเพื่อออก',",
"    'Press Back again to exit': 'กดย้อนกลับอีกครั้งเพื่อออก',\n    'Share Kring': 'แชร์กริ๊ง!',\n    'Rate Kring': 'ให้คะแนนกริ๊ง!',\n    'Invite friends with your link': 'ชวนเพื่อนด้วยลิงก์ของคุณ',\n    'On Google Play': 'บน Google Play',")

# ---- KringAppV8
A='KringAppV8.tsx'
sub(A, "import { initNativeBack } from './native';", "import { initNativeBack } from './native';\nimport { initExitGuard, isTwa, rateMoment } from './playApp';\nimport { RateStrip, rateNow } from './RateStrip';")
sub(A, "import { closeTop, popHandled, useBackLayer } from './backStack';", "import { closeTop, openLayers, popHandled, useBackLayer } from './backStack';")
sub(A, "  }, () => toastRefBack.current('Press Back again to exit')), []);   // eslint-disable-line react-hooks/exhaustive-deps\n",
"  }, () => toastRefBack.current('Press Back again to exit')), []);   // eslint-disable-line react-hooks/exhaustive-deps\n"
"  // 10 Dec (Play testers): the Play Store app is a TWA, where the Capacitor Back above never runs. One guard history step under the\n"
"  // app: Back on the Feed with nothing open shows the same hint first, a second Back leaves (playApp.ts initExitGuard).\n"
"  useEffect(() => initExitGuard({\n"
"    atRoot: () => openLayers() === 0 && !histSheetRef.current && tabNowRef.current === 'feed',\n"
"    hint: () => toastRefBack.current('Press Back again to exit'),\n"
"  }), []);   // eslint-disable-line react-hooks/exhaustive-deps\n"
"  // 10 Dec rate moment: leaving a chat where the other person replied (and I wrote too) is a happy moment (RateStrip decides)\n"
"  const threadMsgsRef = useRef<{ sender: string }[] | null>(null);\n"
"  const prevSheetRate = useRef(sheet);\n"
"  useEffect(() => {\n"
"    const was = prevSheetRate.current; prevSheetRate.current = sheet;\n"
"    if (was !== 'thread' || sheet === 'thread') return;\n"
"    const m = threadMsgsRef.current || [];\n"
"    if (m.some((x) => x.sender === 'them') && m.some((x) => x.sender === 'me')) rateMoment('reply');\n"
"  }, [sheet]);\n")
sub(A, "  const chatTr = useChatTranslate(live && sheet === 'thread', activeThread?.id ?? null, activeThread?.messages ?? [], lang);\n",
"  const chatTr = useChatTranslate(live && sheet === 'thread', activeThread?.id ?? null, activeThread?.messages ?? [], lang);\n"
"  if (sheet === 'thread') threadMsgsRef.current = (activeThread?.messages as { sender: string }[] | undefined) || null;\n")
print("ok")
# share helper (one place)
sub(A, "  const shareWinUrl = () => withRef(kxInviteLink(null), getMyRef());\n",
"  const shareWinUrl = () => withRef(kxInviteLink(null), getMyRef());\n"
"  /** 10 Dec (Play testers): \"Share Kring\" in Me and Settings = the same invite entry as everywhere (kr8:sharelink → Bring your friends\n"
"   *  panel with my ?ref= link; no account → one-tap share of the app link). Call straight from the tap. */\n"
"  const shareKringApp = () => { funnel(v5LogClient, 'share_app', tab); window.dispatchEvent(new Event('kr8:sharelink')); };\n")
# Me tab rows
sub(A, "              onSettings={() => setSheet('settings')} onHelp={() => setSheet('help')}\n",
"              onSettings={() => setSheet('settings')} onHelp={() => setSheet('help')}\n"
"              onShareApp={shareKringApp} onRate={isTwa() ? rateNow : undefined}\n")
# member settings: a group before Help
sub(A, "            <div className=\"kme-grp\">\n              {/* 18 Nov (0097): Help opens Kring Helper (the email is a small line inside it) */}\n",
"            <div className=\"kme-grp\">\n"
"              {/* 10 Dec (Play testers): share the app with my invite link; rate it on Google Play (Android app only, opens the Play Store page) */}\n"
"              <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setShareApp\" onClick={() => { setSheet(null); shareKringApp(); }}>\n"
"                <span>{L('Share Kring')}<small className=\"kpa-sub\">{L('Invite friends with your link')}</small></span><em>›</em>\n"
"              </div>\n"
"              {isTwa() ? (\n"
"                <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setRate\" onClick={rateNow}>\n"
"                  <span>{L('Rate Kring')}<small className=\"kpa-sub\">{L('On Google Play')}</small></span><em>↗</em>\n"
"                </div>\n"
"              ) : null}\n"
"            </div>\n"
"            <div className=\"kme-grp\">\n              {/* 18 Nov (0097): Help opens Kring Helper (the email is a small line inside it) */}\n")
# visitor settings: before Help and contact
sub(A, "              <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setContact\" onClick={() => setSheet('help')}\n                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet('help'); } }}>\n                <span>{L('Help and contact')}</span>\n                <span>›</span>\n",
"              <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setShareApp\" onClick={() => { setSheet(null); shareKringApp(); }}>\n"
"                <span>{L('Share Kring')}</span>\n                <span>›</span>\n              </div>\n"
"              {isTwa() ? (\n                <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setRate\" onClick={rateNow}>\n"
"                  <span>{L('Rate Kring')}</span>\n                  <span>↗</span>\n                </div>\n              ) : null}\n"
"              <div className=\"srow\" role=\"button\" tabIndex={0} id=\"setContact\" onClick={() => setSheet('help')}\n                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet('help'); } }}>\n                <span>{L('Help and contact')}</span>\n                <span>›</span>\n")
print("ok2")
sub(A, "            onSend={(txt, k) => { funnel(v5LogClient, 'share_tap', 'win_' + k); const u = lineOut(lineInviteUrl(shareWinUrl(), shareLang)); openOut(lineShareUrl(txt, u)); }} />\n        )}\n",
"            onSend={(txt, k) => { funnel(v5LogClient, 'share_tap', 'win_' + k); const u = lineOut(lineInviteUrl(shareWinUrl(), shareLang)); openOut(lineShareUrl(txt, u)); }} />\n        )}\n"
"        {/* 10 Dec (Play testers): Rate Kring strip after a happy moment, Android app only (RateStrip.tsx) */}\n"
"        {((live && signedIn && !!v5Card) || isDemo) && (\n"
"          <RateStrip lang={lang} blocked={!!sheet || !!goPlayer || installAsking || pushOptOpen || buildOpen || photoOpen || shareWin || !!kxCeleb || connInvite} />\n"
"        )}\n")
print("ok3")
