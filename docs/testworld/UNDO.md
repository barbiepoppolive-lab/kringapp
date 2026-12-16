# Kring Test (test world) — UNDO (10 Dec)

Live: Cloudflare deployment df75b837-9132-4b42-82c8-514e0c727f5b (before it: 5cda7488-6423-4f6b-9b61-d0cb94772e60, the leaderboard release).
Tree: /home/claude/rel19_site (= rel18_site hard-linked + this build). Deploy script with checks + auto-rollback:
/mnt/user-data/outputs/testworld_10dec/deploy.sh

## 1. Website back (one call, seconds)
    set -a; . <cloudflare.env>; set +a
    bash /home/claude/cf.sh POST "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/kringapp/deployments/5cda7488-6423-4f6b-9b61-d0cb94772e60/rollback"
Only /app/?test=1, the TEST badge and admin More → "Kring Test" go away. Nothing else changed in the app.

## 2. Database back
Run supabase/migrations/m341_test_world_UNDO.sql (apply_migration). It
- restores kr8_test_hidden from kr8_fn_backups 'kr8_test_hidden_pre_testworld_10dec' (the only existing function changed),
- ghosts every test-world card, drops the kr8_tw_guard triggers (18 tables) and the member / post / reply triggers,
- drops the new functions. The tables kr8_test_world / kr8_test_world_tpl and the @kring.test accounts stay (inert, ghosted, test).

## 3. Code back
    git revert <the two "Kring Test" commits on tour8-9dec>
