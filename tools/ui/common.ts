import { FLAG, KIND, RARITY } from "../../src/ui/protocol.ts";
import { c, coll, collDetails, type El, has, image, lacks, or, pad, view } from "./dsl.ts";
import { COLOR, FONT, ICON, RARITY_COLORS, SIZE, TEX } from "./theme.ts";

/**
 * Namespace "dt_common": atoms shared by every DIMENSIONAL TRADER screen.
 *
 * Buttons read their data from the server form "form_buttons" collection:
 *   #form_button_text     label (+ invisible protocol markers)
 *   #form_button_texture  icon path set by ActionFormData.button(text, icon)
 */
export const NS_COMMON = "dt_common";
export const FORM_BUTTONS = "form_buttons";

export const btnText = (): El => coll(FORM_BUTTONS, "#form_button_text");
export const T = "#form_button_text";

/** Visibility binding pair for "button text contains any of markers". */
export function whenButton(expr: string): El[] {
  return [btnText(), view(expr)];
}

/** Every button kind marker. */
export const ALL_KINDS = Object.values(KIND);
/** Row-like kinds; a button without any kind marker also renders as a row. */
export const ROWISH = or(has(T, KIND.ROW, KIND.TILE, KIND.CARD), lacks(T, ...ALL_KINDS));

export function label(text: string, extra: El = {}): El {
  return {
    type: "label",
    text,
    color: COLOR.white,
    font_type: FONT.body,
    shadow: false,
    ...extra,
  };
}

/** Label bound to the current button's text. */
export function buttonLabel(extra: El = {}): El {
  return label("#form_button_text", { ...extra, bindings: [btnText()] });
}

/** Rarity strip variants (tinted white texture), one visible at a time. */
export function rarityStrips(size: [number | string, number | string], extra: El = {}): Array<Record<string, El>> {
  return RARITY.map((marker, i) =>
    c(`rarity_${i}`, image(TEX("white"), size, { color: RARITY_COLORS[i] as number[], ...extra, bindings: whenButton(has(T, marker)) })),
  );
}

export function commonNamespace(): Record<string, unknown> {
  return {
    namespace: NS_COMMON,

    empty: { type: "panel", size: [0, 0] },

    // ---------------------------------------------------------------- scrolling
    scroll_track: image(TEX("scroll_track"), [3, "100%"], { layer: 3 }),
    scroll_box: image(TEX("scroll_handle"), [4, "100%"], { layer: 4 }),
    scroll_box_touch: image(TEX("scroll_handle"), ["100%", "100%"], {
      layer: 3,
      alpha: "@common.anim_scrollbar_box_fadeout",
    }),
    "scroll@common.scrolling_panel": {
      $show_background: false,
      size: ["100%", "100%"],
      $scroll_size: [4, "100% - 4px"],
      $scrolling_pane_size: ["100% - 2px", "100%"],
      $scrolling_pane_offset: [0, 0],
      $scroll_bar_right_padding_size: [0, 0],
      $scroll_track_image_control: "dt_common.scroll_track",
      $scroll_box_mouse_image_control: "dt_common.scroll_box",
      $scroll_box_touch_image_control: "dt_common.scroll_box_touch",
    },

    // ---------------------------------------------------------------- icons
    /** Icon bound to the current button's texture (hidden when the button has none). */
    btn_icon: {
      type: "image",
      bindings: [
        coll(FORM_BUTTONS, "#form_button_texture", "#texture"),
        coll(FORM_BUTTONS, "#form_button_texture_file_system", "#texture_file_system"),
        view("(not ((#texture = '') or (#texture = 'loading')))"),
      ],
    },
    /**
     * Icon slot for stack panels: collapses when the button has no icon
     * (vanilla server_form.dynamic_button pattern).
     */
    btn_icon_slot: {
      type: "panel",
      $slot_size: [20, "100%"],
      $icon_size: [16, 16],
      size: "$slot_size",
      bindings: [
        {
          binding_type: "view",
          source_control_name: "icon",
          resolve_sibling_scope: true,
          source_property_name: "(not (#texture = ''))",
          target_property_name: "#visible",
        },
      ],
      controls: [c("icon@dt_common.btn_icon", { size: "$icon_size", layer: 3 })],
    },

    // ---------------------------------------------------------------- buttons
    /**
     * Base form button. Textures and content are injected with variables:
     *   $t_default $t_hover $t_pressed $t_locked  9-slice state textures
     *   $btn_content                               element drawn above the states
     * Disabled when the label carries FLAG.DISABLED (locked state, no press).
     */
    "btn@common.button": {
      $pressed_button_name: "button.form_button_click",
      "$t_default|default": TEX("btn_default"),
      "$t_hover|default": TEX("btn_hover"),
      "$t_pressed|default": TEX("btn_pressed"),
      "$t_locked|default": TEX("btn_locked"),
      "$btn_content|default": "dt_common.empty",
      "$state_layer|default": 1,
      "$content_layer|default": 2,
      locked_control: "locked",
      default_control: "default",
      hover_control: "hover",
      pressed_control: "pressed",
      bindings: [collDetails(FORM_BUTTONS), btnText(), view(lacks(T, FLAG.DISABLED), "#enabled")],
      controls: [
        c("default", image("$t_default", ["100%", "100%"], { layer: "$state_layer" })),
        c("hover", image("$t_hover", ["100%", "100%"], { layer: "$state_layer" })),
        c("pressed", image("$t_pressed", ["100%", "100%"], { layer: "$state_layer" })),
        c("locked", image("$t_locked", ["100%", "100%"], { layer: "$state_layer" })),
        c("content@$btn_content", { layer: "$content_layer" }),
      ],
    },

    /** Close (X): closes the whole form stack. */
    "close@common.button": {
      size: [SIZE.close, SIZE.close],
      $pressed_button_name: "button.menu_exit",
      locked_control: "",
      default_control: "default",
      hover_control: "hover",
      pressed_control: "pressed",
      $button_tts_header: "accessibility.button.close",
      controls: [
        c("default", image(TEX("btn_default"), ["100%", "100%"], { layer: 1 })),
        c("hover", image(TEX("btn_danger_hover"), ["100%", "100%"], { layer: 1 })),
        c("pressed", image(TEX("btn_danger_pressed"), ["100%", "100%"], { layer: 1 })),
        c("glyph", image(ICON("close"), [10, 10], { layer: 2 })),
      ],
    },

    // ---------------------------------------------------------------- misc
    divider: image(TEX("divider"), ["100%", 1]),
    section_line: image(TEX("section_line"), ["100%", 2]),
    spacer_2: pad("100%", 2),
    spacer_4: pad("100%", 4),
  };
}
