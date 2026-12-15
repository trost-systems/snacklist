#!/usr/bin/env bash
# Job 69: types utterances into the skill's DEVELOPMENT stage with Amazon's simulator and prints,
# per utterance, what Alexa did: the request she sent to the skill (LaunchRequest, an intent) and
# what she said, or that it never reached the skill. Text only: the simulator skips speech
# recognition, so a misheard "Snacklist" cannot show up here (docs/ALEXA.md).
#
#   scripts/alexa-simulate.sh [locale …]   default: every locale, the live Snacklist skill
#   ALEXA_SKILL_ID=amzn1.ask.skill.… scripts/alexa-simulate.sh   another skill
#
# Needs the ASK CLI (v2) signed in to the developer account, with testing enabled for development.
set -euo pipefail
cd "$(dirname "$0")/.."
skill="${ALEXA_SKILL_ID:-amzn1.ask.skill.ad766331-e979-4a6e-95f1-30198b0a34cb}"
declare -A utterances=(
  [de]='öffne snacklist|sag snacklist füge milch hinzu|sag snacklist ich brauche milch|sag snacklist setz milch drauf|frag snacklist was auf der liste steht'
  [en]="open snacklist|ask snacklist to add milk|tell snacklist we need milk|ask snacklist to put milk on the list|ask snacklist what's on the list"
)
locales=("$@")
((${#locales[@]})) || mapfile -t locales < <(jq -r '.manifest.publishingInformation.locales | keys[]' alexa/skill-package/skill.json)

failed=0
for locale in "${locales[@]}"; do
  IFS='|' read -ra said <<<"${utterances[${locale%%-*}]}"
  for utterance in "${said[@]}"; do
    id="$(ask smapi simulate-skill -s "$skill" -g development --device-locale "$locale" \
      --input-content "$utterance" --session-mode FORCE_NEW_SESSION | jq -r .id)"
    result=""
    for _ in $(seq 30); do
      result="$(ask smapi get-skill-simulation -s "$skill" -g development -i "$id")"
      [[ $(jq -r .status <<<"$result") == IN_PROGRESS ]] || break
      sleep 2
    done
    line="$(jq -r '
      (.result.skillExecutionInfo.invocations[0].invocationRequest.body.request // null) as $r
      | if .status != "SUCCESSFUL" then "simulation \(.status): \(.result.error.message // "")"
        elif $r == null then "NOT ROUTED to the skill: \(.result.error.message // ([.result.alexaExecutionInfo.alexaResponses[]?.content.caption] | join(" ")))"
        else "\($r.type)\(if $r.intent then " \($r.intent.name) \($r.intent.slots // {} | [.[] | select(.value) | "\(.name)=\(.value)"] | join(" "))" else "" end) -> \([.result.alexaExecutionInfo.alexaResponses[]?.content.caption] | join(" "))"
        end' <<<"$result")"
    [[ $line == NOT\ ROUTED* || $line == simulation* ]] && failed=1
    printf '%s  %-45s %s\n' "$locale" "$utterance" "$line"
  done
done
exit "$failed"
