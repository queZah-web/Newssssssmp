import { HUD, MARK, TONE } from "../../src/ui/protocol.ts";
import { c, type Child, type El, global, has, image, lacks, or, view } from "./dsl.ts";
import { label } from "./common.ts";
import { COLOR, ICON, SIZE, TEX, TONE_COLORS, TONE_ICONS } from "./theme.ts";

/**
 * Namespace "dt_hud": in-game HUD elements fed through the title channel.
 *
 * Wallet chip: a persistent label that keeps the last title containing
 * MARK + HUD.DATA (preserved-title technique: a hidden data control copies the
 * title into a local property_bag value whenever a new matching title
 * arrives). Our data titles are hidden from the vanilla title display.
 *
 * Toasts: a second "hud_title_text_factory" creates our toast control for
 * every title; it is only visible for MARK + HUD.TOAST titles and runs its own
 * slide/fade animation, destroying itself when done. The script side
 * (src/ui/hud.ts) never sends HUD data while a toast is on screen.
 */
export const NS_HUD = "dt_hud";

const TITLE = "#hud_title_text_string";
const DATA = "dt_wallet_data";
const TONES = [TONE.INFO, TONE.SUCCESS, TONE.WARNING, TONE.ERROR, TONE.RARE];

/** toast timings (seconds) - keep in sync with HudChannel TOAST_TICKS */
export const TOAST_TIMING = { in: 0.25, stay: 3.0, out: 0.4 } as const;

function chip(pos: string, anchor: "top_left" | "top_right", offset: [number, number]): El {
  return {
    type: "panel",
    size: ["100%cm", "100%cm"],
    anchor_from: anchor,
    anchor_to: anchor,
    offset,
    layer: 20,
    bindings: [
      {
        binding_type: "view",
        source_control_name: DATA,
        source_property_name: `(${has("#preserved_text", pos)} and ${lacks("#preserved_text", HUD.OFF)})`,
        target_property_name: "#visible",
      },
    ],
    controls: [
      c("bg", image(TEX("hud_chip"), ["100%sm + 10px", "100%sm + 6px"], { layer: 1 })),
      c(
        "text",
        label("#text", {
          size: ["default", "default"],
          layer: 2,
          localize: false,
          bindings: [
            {
              binding_type: "view",
              source_control_name: DATA,
              source_property_name: "#preserved_text",
              target_property_name: "#text",
            },
          ],
        }),
      ),
    ],
  };
}

const toneVisible = (i: number): El[] => [
  global(TITLE),
  view(i === 0 ? or(has(TITLE, TONES[0] as string), lacks(TITLE, ...TONES)) : has(TITLE, TONES[i] as string)),
];

export function hudNamespace(): Record<string, unknown> {
  const x0 = SIZE.toastWidth + 8;
  const toneIcons: Child[] = TONES.map((_, i) =>
    c(
      `icon_${i}`,
      image(ICON(TONE_ICONS[i] as string), [12, 12], {
        anchor_from: "top_left",
        anchor_to: "top_left",
        offset: [7, 5],
        layer: 3,
        bindings: toneVisible(i),
      }),
    ),
  );
  const toneBars: Child[] = TONES.map((_, i) =>
    c(
      `bar_${i}`,
      image(TEX("white"), [2, 14], {
        color: TONE_COLORS[i] as number[],
        anchor_from: "top_left",
        anchor_to: "top_left",
        offset: [2, 4],
        layer: 3,
        bindings: toneVisible(i),
      }),
    ),
  );

  return {
    namespace: NS_HUD,

    layer: {
      type: "panel",
      size: ["100%", "100%"],
      controls: [
        c(DATA, {
          type: "panel",
          size: [0, 0],
          property_bag: { "#preserved_text": "" },
          bindings: [
            global(TITLE),
            global(TITLE, "#preserved_text", "visibility_changed"),
            view(`(not (${TITLE} = #preserved_text) and ${has(TITLE, MARK + HUD.DATA)})`),
          ],
        }),
        c("chip_left", chip(HUD.POS_LEFT, "top_left", [4, 4])),
        c("chip_right", chip(HUD.POS_RIGHT, "top_right", [-4, 4])),
      ],
    },

    // ------------------------------------------------------------ toast
    toast_alpha_in: {
      anim_type: "alpha",
      easing: "out_quad",
      duration: TOAST_TIMING.in,
      from: 0,
      to: 1,
      next: "@dt_hud.toast_alpha_stay",
    },
    toast_alpha_stay: { anim_type: "wait", duration: TOAST_TIMING.stay, next: "@dt_hud.toast_alpha_out" },
    toast_alpha_out: {
      anim_type: "alpha",
      easing: "in_quad",
      duration: TOAST_TIMING.out,
      from: 1,
      to: 0,
      destroy_at_end: "hud_title_text",
    },
    toast_slide_in: {
      anim_type: "offset",
      easing: "out_cubic",
      duration: TOAST_TIMING.in + 0.1,
      from: [x0, 40],
      to: [-4, 40],
      next: "@dt_hud.toast_slide_stay",
    },
    toast_slide_stay: { anim_type: "wait", duration: TOAST_TIMING.stay - 0.1, next: "@dt_hud.toast_slide_out" },
    toast_slide_out: {
      anim_type: "offset",
      easing: "in_cubic",
      duration: TOAST_TIMING.out,
      from: [-4, 40],
      to: [x0, 40],
    },

    toast: {
      type: "panel",
      size: [SIZE.toastWidth, "100%cm"],
      anchor_from: "top_right",
      anchor_to: "top_right",
      offset: "@dt_hud.toast_slide_in",
      alpha: "@dt_hud.toast_alpha_in",
      propagate_alpha: true,
      layer: 40,
      bindings: [global(TITLE), view(has(TITLE, MARK + HUD.TOAST))],
      controls: [
        c("frame", {
          type: "panel",
          size: ["100%", "100%cm"],
          controls: [
            c("bg", image(TEX("toast_bg"), ["100%", "100%sm + 10px"], { anchor_from: "top_left", anchor_to: "top_left", layer: 1 })),
            c(
              "text",
              label(TITLE, {
                size: [SIZE.toastWidth - 28, "default"],
                anchor_from: "top_left",
                anchor_to: "top_left",
                offset: [23, 5],
                layer: 2,
                localize: false,
                color: COLOR.white,
                bindings: [global(TITLE)],
              }),
            ),
            ...toneBars,
            ...toneIcons,
          ],
        }),
      ],
    },
  };
}

/** Modifications applied to the vanilla "hud" namespace (RP/ui/hud_screen.json). */
export function hudOverrides(): Record<string, unknown> {
  return {
    namespace: "hud",
    root_panel: {
      modifications: [
        {
          array_name: "controls",
          operation: "insert_back",
          value: [
            { "dt_hud_layer@dt_hud.layer": {} },
            {
              dt_toast_area: {
                type: "panel",
                size: ["100%", "100%"],
                factory: {
                  name: "hud_title_text_factory",
                  control_ids: { hud_title_text: "hud_title_text@dt_hud.toast" },
                },
              },
            },
          ],
        },
      ],
    },
    // keep add-on data/toast titles out of the big vanilla title display
    hud_title_text: {
      bindings: [global(TITLE), view(lacks(TITLE, MARK))],
    },
  };
}
