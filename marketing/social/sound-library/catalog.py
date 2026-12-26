"""One row per sound. Source times in seconds. First contact is the alignment point."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Shot:
    source: str
    start: float
    duration: float
    contacts: tuple[float, ...]
    label: str


@dataclass(frozen=True)
class Cue:
    slug: str
    name: str
    family: str
    timbre: str
    trigger: str
    app: str
    shots: tuple[Shot, ...]
    kind: str = "Proposal"
    app_db: int | None = None


def clip(source, start, hit, label, duration=2.4):
    return Shot(
        source, start, duration, (hit,) if isinstance(hit, (int, float)) else hit, label
    )


CATALOG = [
    Cue(
        "check",
        "Tick off",
        "List",
        "Cork pop",
        "Land the pop as the strike crosses the item. On parchment, use the same pop at the end of the mark.",
        "Play on a direct tick. Suppress the matching sync event.",
        (
            clip("02", 32.32, 33.28, "Cheese · phone"),
            clip("02", 3.44, 4.43, "Cheese · parchment"),
            clip("sync", 7.7, 8.67, "Eggs · real app"),
        ),
        "Film reference",
        -9,
    ),
    Cue(
        "undo",
        "Undo a tick",
        "List",
        "Click and paper return",
        "A dry press, then the familiar paper pop 200 ms later when the row returns.",
        "Confirm the restored row once. Skip the initial click when the device already gives tap feedback.",
        (clip("02", 34.88, 35.95, "Cheese returns"),),
        "Film reference",
        -10,
    ),
    Cue(
        "add",
        "Add one item",
        "List",
        "Paper pop",
        "Start the shuffle just before the new row. The pop lands when the name becomes readable, whoever added it.",
        "Use for a local add only. Keep other people’s updates silent and visible.",
        (
            clip("add", 3.1, 4.12, "Honey · real app"),
            clip("05", 24.2, 25.21, "Lemon · shared list"),
            clip("05", 2.68, 3.76, "Lemon · parchment"),
        ),
        "Film reference",
        -10,
    ),
    Cue(
        "batch",
        "Add several items",
        "List",
        "Paper fan",
        "A short flutter ends in one pop when the group appears. Use one cue for the whole batch.",
        "One quiet confirmation for your own batch. Never a sound per ingredient.",
        (
            clip("voice", 3.9, 4.86, "Three groceries · real app"),
            clip("call", 19.55, 21.03, "Anna’s three additions"),
        ),
        app_db=-10,
    ),
    Cue(
        "offer",
        "Offer to bring it",
        "List",
        "Wooden token",
        "A small wooden piece settles into place under the row as the member’s name appears.",
        "Only for your own saved offer. Stay quiet for other members.",
        (
            clip("pilot", 35.04, 36.04, "Lady Goose · 12 plates"),
            clip(
                "camp",
                9.75,
                (10.28, 10.96, 11.64, 12.32),
                "Camping gear · four offers",
                3.6,
            ),
        ),
        app_db=-10,
    ),
    Cue(
        "withdraw",
        "Withdraw an offer",
        "List",
        "Token lifted",
        "Lift the same wooden token as the name clears. Leave the item open for the next volunteer.",
        "Only for a withdrawal you made. A tick that clears offers gets the cork alone.",
        (clip("pilot", 28.12, 29.31, "The plates are free"),),
        app_db=-11,
    ),
    Cue(
        "sheet",
        "Open a sheet",
        "Controls",
        "Card sliding up",
        "Follow the top edge of the sheet. Use this once to teach the gesture.",
        "Keep navigation silent. The sheet movement already shows what opened.",
        (
            clip("add", 0.4, 1.44, "Quick add · real app"),
            clip("pilot", 30.44, 31.43, "Hold to edit"),
        ),
    ),
    Cue(
        "choose",
        "Select an option",
        "Controls",
        "Small wooden switch",
        "A light two-part click as the option changes state. Save the heavier token for Done.",
        "Stay silent on routine switches. Prefer the visible state and familiar device feedback.",
        (clip("pilot", 32.04, 32.96, "I’ll bring it", 1.8),),
    ),
    Cue(
        "amount",
        "Set a quantity",
        "Controls",
        "Two counting clicks",
        "Mark the completed amount once. Keep the individual keystrokes silent.",
        "Skip keyboard sounds. Let the device handle typing feedback.",
        (clip("pilot", 33.56, 34.41, "Set the amount to 12", 1.8),),
    ),
    Cue(
        "listen",
        "Start listening",
        "Controls",
        "Hollow wood tap",
        "A single short tap when Listening appears. Leave the spoken phrase clear.",
        "Keep the microphone path silent so the cue cannot enter the recording.",
        (clip("voice", 0.3, 1.26, "Microphone · real app"),),
    ),
    Cue(
        "send",
        "Send a request",
        "Messages",
        "Envelope flick",
        "A light outward flick as the message leaves. It only means sent.",
        "The assistant has its own interface. No extra Snacklist sound.",
        (clip("03", 30.36, 31.47, "Ask for cheese and walnuts"),),
    ),
    Cue(
        "reply",
        "Receive a reply",
        "Messages",
        "Folded paper landing",
        "A low tap as the reply settles. Keep the list pop for an actual change.",
        "No extra Snacklist cue for an assistant reply.",
        (clip("03", 26.68, 27.94, "A cold Christmas lunch", 3.2),),
    ),
    Cue(
        "focus",
        "Highlight a detail",
        "Editing",
        "Soft lens click",
        "Catch the last part of the zoom, when the yogurt detail comes into focus.",
        "An editorial cue only. A highlighted row stays silent.",
        (clip("yogurt", 5.7, 6.48, "Plain · 10% fat · 500 g", 2.8),),
    ),
    Cue(
        "wipe",
        "Cut to the phone",
        "Editing",
        "Woven cloth brush",
        "Center the brush on the moving seam. It connects a story to a demonstration.",
        "Leave normal screen changes silent.",
        (
            clip("05", 22.6, 23.61, "Portrait to shopping list"),
            clip("03", 34.16, 35.14, "Chat to list", 1.8),
        ),
    ),
    Cue(
        "turn",
        "Change direction",
        "Editing",
        "Cart wheel scuff",
        "A little rubber grip on the pivot sells the U-turn. Give the reaction space.",
        "For physical motion in a story only.",
        (clip("call", 4.34, 5.32, "Back to the pasta aisle"),),
    ),
    Cue(
        "land",
        "Land an object",
        "Editing",
        "Platter bounce",
        "The first contact carries the weight. Two diminishing rebounds sell the landing.",
        "For props and illustrated objects only.",
        (clip("05", 13.56, 14.53, "Lemon touches down", 2.8),),
    ),
    Cue(
        "signature",
        "Close with Snacklist",
        "Brand",
        "On the taps",
        "Three strokes arrive on C, E and G. E starts the check. The lower notes support the high C as the squares form.",
        "Reserve the complete phrase for brand moments. Keep everyday launches silent.",
        (clip("logo", 0, 0.127, "Round 5 · selected outro"),),
        "Round 5 reference",
    ),
]
assert len(CATALOG) <= 20 and len({c.slug for c in CATALOG}) == len(CATALOG)
