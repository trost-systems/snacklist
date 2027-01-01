#!/bin/bash
set -euo pipefail
cd "${SNACKLIST_REPO:-/workspace/snacklist}"
branch=feat/ob-w-onboarding
out=$(mktemp -d "$HOME/ob-w.XXXXXX")
trap 'echo "Output $out"' EXIT
git fetch origin "$branch"
git worktree add --detach "$out/tree" FETCH_HEAD
cd "$out/tree/app"
read -r phone ios < <(xcrun simctl list -j | python3 -c '
import sys,json
d=json.load(sys.stdin)
r=max((x for x in d["runtimes"] if x["isAvailable"] and ".iOS-" in x["identifier"]),key=lambda x:tuple(map(int,x["version"].split("."))))
print(next(x["identifier"] for x in r.get("supportedDeviceTypes",d["devicetypes"]) if x["name"].startswith("iPhone")),r["identifier"])')
udid=$(xcrun simctl create "OB-W ${out##*.}" "$phone" "$ios")
xcrun simctl boot "$udid"
open -a Simulator --args -CurrentDeviceUDID "$udid"
xcrun simctl bootstatus "$udid" -b
xcrun simctl spawn "$udid" defaults write NSGlobalDomain AppleLanguages -array en
xcrun simctl shutdown "$udid"
xcrun simctl bootstatus "$udid" -b
cat >test_driver/ob_walk.dart <<'DART'
import 'dart:io';
import 'package:family_groceries/main.dart' as app;
import 'package:flutter/gestures.dart';
import 'package:flutter/widgets.dart';

Future<void> pause(int ms) => Future.delayed(Duration(milliseconds:ms));
Future<Element> locate(String label) async {
  for (var i=0;i<200;i++){
    Element? found;
    void visit(Element e){
      final w=e.widget;
      if(w is Text && (w.data==label || w.semanticsLabel==label)) found=e;
      if(found==null) e.visitChildren(visit);
    }
    WidgetsBinding.instance.rootElement?.visitChildren(visit);
    if(found!=null) return found!;
    await pause(100);
  }
  throw StateError(label);
}
var pointer=100;
Future<void> tap(String label) async {
  final e=await locate(label);
  await Scrollable.ensureVisible(e,alignment:.5);
  await pause(300);
  final box=e.findRenderObject() as RenderBox;
  final p=box.localToGlobal(box.size.center(Offset.zero));
  final id=pointer++;
  GestureBinding.instance.handlePointerEvent(PointerDownEvent(pointer:id,position:p));
  await pause(80);
  GestureBinding.instance.handlePointerEvent(PointerUpEvent(pointer:id,position:p));
  await pause(350);
}
Future<void> shot(String name) async {
  print('OBSHOT $name');
  await pause(1150);
}
Future<void> main() async {
  await app.main();
  try {
    await locate('Start your list');
    await pause(1500);
    await shot('01-entry');
    for (final option in ['Join a shared list with a code','Start with groceries','Avocado toast']) {
      await tap(option);
      await pause(450);
      await shot(option.split(' ').first.toLowerCase());
      FocusManager.instance.primaryFocus?.unfocus();
      await WidgetsBinding.instance.handlePopRoute();
      await pause(450);
    }
    await tap('Tomato pasta');
    await tap('Salt');
    await shot('02-pantry');
    await tap('Continue');
    await tap('Aldi');
    await tap('Tesco');
    await tap('Just me');
    await shot('03-goals');
    await tap('Continue');
    await shot('04-building');
    await locate('Your list');
    await shot('05-preview');
    await tap('Don’t save');
    await shot('06-choice');
    await tap('See optional Premium plans');
    await pause(1200);
    await shot('07-plans');
    await Scrollable.ensureVisible(await locate('Continue free'),alignment:.5);
    await pause(350);
    await shot('08-terms');
    await tap('Continue free');
    await shot('09-list');
    await tap('More');
    await shot('10-more');
    print('OBDONE');
  } catch(e) { print('OBFAILED $e'); }
  await pause(700);
  exit(0);
}
DART
flutter pub get
flutter run --debug --no-hot -d "$udid" --dart-define=FLAGS_ON=onboarding-ob-w \
  -t test_driver/ob_walk.dart 2>&1 | tee "$out/run.log" | (
  video=
  finish_video() {
    if [[ -n "$video" ]]; then
      kill -INT "$video" 2>/dev/null || true
      wait "$video" || true
    fi
  }
  trap finish_video EXIT
  while IFS= read -r line; do
    echo "$line"
    if [[ "$line" =~ OBSHOT\ ([a-z0-9-]+) ]]; then
      name=${BASH_REMATCH[1]}
      if [[ -z "$video" ]]; then
        xcrun simctl io "$udid" recordVideo "$out/flow.mov" </dev/null &
        video=$!
      fi
      xcrun simctl io "$udid" screenshot "$out/$name.png" </dev/null
    fi
  done
  finish_video
  trap - EXIT
)
grep -q OBDONE "$out/run.log"
test -s "$out/flow.mov"
