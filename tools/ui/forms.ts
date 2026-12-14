import { FLAG, KIND, MARK, RARITY, TEMPLATE, TONE } from "../../src/ui/protocol.ts";
import { and, c, type Child, type El, global, has, image, lacks, or, pad, panel, stack, view } from "./dsl.ts";
import { ALL_KINDS, buttonLabel, FORM_BUTTONS, label, rarityStrips, ROWISH, T, whenButton } from "./common.ts";
import { COLOR, FONT, ICON, RARITY_COLORS, SIZE, TEX, TONE_COLORS, TONE_ICONS } from "./theme.ts";

/**
 * Namespace "dt_forms": the premium skin for server forms.
 *
 * Routing (all decided client-side from strings, see src/ui/protocol.ts):
 *   title contains MARK            -> our skin replaces the vanilla form
 *   MARK + TEMPLATE.DASHBOARD      -> sidebar (player + stats) + tile grid
 *   MARK + TEMPLATE.LIST           -> scrolling list (default)
 *   MARK + TEMPLATE.GRID           -> item card grid + toolbar
 *   MARK + TEMPLATE.DIALOG         -> compact centered dialog with tone
 * Buttons choose their look from the KIND marker at the start of their label.
 * Ordering contract (enforced by src/ui/screen.ts): in DASHBOARD and GRID
 * forms every grid button comes before toolbar/nav buttons, so hidden grid
 * cells only ever trail at the end.
 */
export const NS_FORMS = "dt_forms";

const TITLE = "#title_text";
const BODY = "#form_text";
const titleHas = (marker: string): El[] => [global(TITLE), view(has(TITLE, marker))];
const notEmpty = (prop: string): string => `(not (${prop} = ''))`;

const TONES = [TONE.INFO, TONE.SUCCESS, TONE.WARNING, TONE.ERROR, TONE.RARE];

/** collection factory over form_buttons for stack panels */
function buttonsFactory(controls: { button: string; label?: string; header?: string; divider?: string }): El {
  return {
    factory: {
      name: "buttons",
      control_ids: {
        button: controls.button,
        label: controls.label ?? "@dt_common.empty",
        header: controls.header ?? "@dt_common.empty",
        divider: controls.divider ?? "@dt_common.empty",
      },
    },
    collection_name: FORM_BUTTONS,
    bindings: [global("#form_button_contents", "#collection_length")],
  };
}

/** grid over form_buttons; the number of cells follows the button count */
function buttonsGrid(template: string): El {
  return {
    type: "grid",
    size: ["100%", "default"],
    anchor_from: "top_left",
    anchor_to: "top_left",
    grid_item_template: template,
    grid_rescaling_type: "horizontal",
    collection_name: FORM_BUTTONS,
    bindings: [global("#form_button_contents", "#maximum_grid_items")],
  };
}

/** a scrolling area whose content is another element of this namespace */
function scroll(content: string): Child {
  return c("scroll@dt_common.scroll", { $scrolling_content: `${NS_FORMS}.${content}` });
}

/** Header: logo, title, optional nav strip (BACK buttons), close. */
function header(withNav: boolean): El {
  const items: Child[] = [
    c("logo_slot", panel([20, "100%"], [c("logo", image(ICON("logo"), [16, 16]))])),
    c(
      "title_slot",
      panel(["fill", "100%"], [
        c(
          "title",
          label(TITLE, {
            font_type: FONT.title,
            size: ["100%", "default"],
            max_size: ["100%", 20],
            anchor_from: "left_middle",
            anchor_to: "left_middle",
            offset: [2, 1],
            bindings: [global(TITLE)],
          }),
        ),
      ]),
    ),
  ];
  if (withNav) items.push(c("nav@dt_forms.nav_strip", {}));
  items.push(c("gap", pad(3, "100%")));
  items.push(c("close_slot", panel([SIZE.close, "100%"], [c("close@dt_common.close", {})])));
  return stack("horizontal", ["100%", SIZE.header], items);
}

/** Window chrome shared by action and modal forms. */
function windowFrame(body: Child, max: [number, number], withNav: boolean): El {
  return image(TEX("window"), [`100% - ${SIZE.windowMargin}px`, `100% - ${SIZE.windowMargin}px`], {
    max_size: max,
    layer: 1,
    controls: [
      c(
        "frame",
        stack(
          "vertical",
          ["100% - 10px", "100% - 6px"],
          [
            c("header", header(withNav)),
            c("line", image(TEX("divider"), ["100%", 1])),
            c("gap_top", pad("100%", 4)),
            body,
            c("gap_bottom", pad("100%", 3)),
          ],
          { layer: 1 },
        ),
      ),
    ],
  });
}

// ------------------------------------------------------------------ buttons

interface Variant {
  name: string;
  height: number;
  visible: string;
  textures: [string, string, string, string];
  content: string;
}

function variant(v: Variant): Child {
  return c(
    v.name,
    panel(
      ["100%", v.height + SIZE.gap],
      [
        c("btn@dt_common.btn", {
          size: ["100%", v.height],
          anchor_from: "top_left",
          anchor_to: "top_left",
          $t_default: v.textures[0],
          $t_hover: v.textures[1],
          $t_pressed: v.textures[2],
          $t_locked: v.textures[3],
          $btn_content: `${NS_FORMS}.${v.content}`,
        }),
      ],
      { bindings: whenButton(v.visible) },
    ),
  );
}

const ROW_TEX: Variant["textures"] = [TEX("row_default"), TEX("row_hover"), TEX("row_pressed"), TEX("row_locked")];
const BTN_TEX: Variant["textures"] = [TEX("btn_default"), TEX("btn_hover"), TEX("btn_pressed"), TEX("btn_locked")];
const PRIMARY_TEX: Variant["textures"] = [
  TEX("btn_primary_default"),
  TEX("btn_primary_hover"),
  TEX("btn_primary_pressed"),
  TEX("btn_locked"),
];
const DANGER_TEX: Variant["textures"] = [
  TEX("btn_danger_default"),
  TEX("btn_danger_hover"),
  TEX("btn_danger_pressed"),
  TEX("btn_locked"),
];
const CHIP_TEX: Variant["textures"] = [TEX("chip_default"), TEX("chip_hover"), TEX("chip_selected"), TEX("btn_locked")];

/** All button looks for vertical lists (list body and dialogs). */
function listEntry(): El {
  return stack(
    "vertical",
    ["100%", "100%c"],
    [
      variant({ name: "row", height: SIZE.row, visible: ROWISH, textures: ROW_TEX, content: "row_content" }),
      variant({
        name: "primary",
        height: SIZE.action,
        visible: has(T, KIND.PRIMARY),
        textures: PRIMARY_TEX,
        content: "action_content",
      }),
      variant({
        name: "secondary",
        height: SIZE.action,
        visible: has(T, KIND.SECONDARY),
        textures: BTN_TEX,
        content: "action_content",
      }),
      variant({
        name: "danger",
        height: SIZE.action,
        visible: has(T, KIND.DANGER),
        textures: DANGER_TEX,
        content: "action_content",
      }),
      variant({
        name: "compact",
        height: SIZE.compact,
        visible: has(T, KIND.CHIP, KIND.PAGE),
        textures: CHIP_TEX,
        content: "chip_content",
      }),
    ],
  );
}

/** horizontal toolbar entry: width follows the kind */
function toolbarEntry(): El {
  const entry = (name: string, w: number, visible: string, textures: Variant["textures"], content: string): Child =>
    c(
      name,
      panel(
        [w + SIZE.gap * 2, "100%"],
        [
          c("btn@dt_common.btn", {
            size: [w, SIZE.compact],
            $t_default: textures[0],
            $t_hover: textures[1],
            $t_pressed: textures[2],
            $t_locked: textures[3],
            $btn_content: `${NS_FORMS}.${content}`,
          }),
        ],
        { bindings: whenButton(visible) },
      ),
    );
  return stack(
    "horizontal",
    ["100%c", "100%"],
    [
      entry("page", 24, has(T, KIND.PAGE), CHIP_TEX, "chip_content"),
      entry("chip", 64, has(T, KIND.CHIP), CHIP_TEX, "chip_content"),
      entry("primary", 72, has(T, KIND.PRIMARY), PRIMARY_TEX, "chip_content"),
      entry("secondary", 72, has(T, KIND.SECONDARY), BTN_TEX, "chip_content"),
      entry("danger", 72, has(T, KIND.DANGER), DANGER_TEX, "chip_content"),
    ],
  );
}

// ------------------------------------------------------------------ namespace

export function formsNamespace(): Record<string, unknown> {
  const dialogToneIcons: Child[] = TONES.map((tone, i) =>
    c(
      `tone_${i}`,
      image(ICON(TONE_ICONS[i] as string), [16, 16], {
        anchor_from: "left_middle",
        anchor_to: "left_middle",
        layer: 2,
        bindings: [global(TITLE), view(i === 0 ? or(has(TITLE, tone), lacks(TITLE, ...TONES)) : has(TITLE, tone))],
      }),
    ),
  );
  const dialogToneBars: Child[] = TONES.map((tone, i) =>
    c(
      `bar_${i}`,
      image(TEX("white"), ["100%", 1], {
        color: TONE_COLORS[i] as number[],
        bindings: [global(TITLE), view(i === 0 ? or(has(TITLE, tone), lacks(TITLE, ...TONES)) : has(TITLE, tone))],
      }),
    ),
  );

  return {
    namespace: NS_FORMS,

    // ================================================================ roots
    long_form_root: panel(
      ["100%", "100%"],
      [
        c("main", {
          ...windowFrame(c("body@dt_forms.body", {}), SIZE.windowMax, true),
          bindings: [global(TITLE), view(lacks(TITLE, MARK + TEMPLATE.DIALOG))],
        }),
        c("dialog@dt_forms.dialog_window", { bindings: titleHas(MARK + TEMPLATE.DIALOG) }),
      ],
      { layer: 2, bindings: titleHas(MARK) },
    ),

    custom_form_root: panel(
      ["100%", "100%"],
      [c("main", windowFrame(c("body", panel(["100%", "fill"], [scroll("custom_content")])), SIZE.formMax, false))],
      { layer: 2, bindings: titleHas(MARK) },
    ),

    body: panel(
      ["100%", "fill"],
      [
        c("dashboard@dt_forms.dashboard_body", { bindings: titleHas(MARK + TEMPLATE.DASHBOARD) }),
        c("grid@dt_forms.grid_body", { bindings: titleHas(MARK + TEMPLATE.GRID) }),
        c("list@dt_forms.list_body", {
          bindings: [
            global(TITLE),
            view(and(lacks(TITLE, MARK + TEMPLATE.DASHBOARD), lacks(TITLE, MARK + TEMPLATE.GRID))),
          ],
        }),
      ],
    ),

    // ================================================================ header nav
    nav_strip: stack("horizontal", ["100%c", "100%"], [], buttonsFactory({ button: "@dt_forms.nav_entry" })),
    nav_entry: panel(
      [SIZE.nav[0] + SIZE.gap, "100%"],
      [
        c("btn@dt_common.btn", {
          size: SIZE.nav,
          anchor_from: "left_middle",
          anchor_to: "left_middle",
          $t_default: TEX("chip_default"),
          $t_hover: TEX("chip_hover"),
          $t_pressed: TEX("chip_selected"),
          $t_locked: TEX("btn_locked"),
          $btn_content: "dt_forms.nav_content",
        }),
      ],
      { bindings: whenButton(has(T, KIND.BACK)) },
    ),
    nav_content: stack(
      "horizontal",
      ["100% - 6px", "100%"],
      [
        c("icon@dt_common.btn_icon_slot", { $slot_size: [12, "100%"], $icon_size: [10, 10] }),
        c("gap", pad(2, "100%")),
        c(
          "text_slot",
          panel(["fill", "100%"], [
            c("text", buttonLabel({ size: ["100%", "default"], anchor_from: "left_middle", anchor_to: "left_middle" })),
          ]),
        ),
      ],
      { anchor_from: "center", anchor_to: "center" },
    ),

    // ================================================================ LIST
    list_body: panel(["100%", "100%"], [scroll("list_content")]),
    list_content: stack(
      "vertical",
      ["100% - 6px", "100%c"],
      [c("intro@dt_forms.intro_block", {}), c("entries@dt_forms.list_entries", {}), c("end", pad("100%", 2))],
      { anchor_from: "top_left", anchor_to: "top_left" },
    ),
    intro_block: panel(
      ["100%", "100%cm + 4px"],
      [
        c("bg", image(TEX("inset"), ["100%", "100%sm + 8px"], { anchor_from: "top_left", anchor_to: "top_left", layer: 1 })),
        c(
          "text",
          label(BODY, {
            size: ["100% - 12px", "default"],
            anchor_from: "top_left",
            anchor_to: "top_left",
            offset: [6, 4],
            layer: 2,
            bindings: [global(BODY)],
          }),
        ),
      ],
      { anchor_from: "top_left", anchor_to: "top_left", bindings: [global(BODY), view(notEmpty(BODY))] },
    ),
    list_entries: stack(
      "vertical",
      ["100%", "100%c"],
      [],
      buttonsFactory({
        button: "@dt_forms.list_entry",
        label: "@dt_forms.list_label",
        header: "@dt_forms.list_header",
        divider: "@dt_forms.list_divider",
      }),
    ),
    list_entry: listEntry(),
    list_label: panel(
      ["100%", "100%c + 4px"],
      [
        c(
          "text",
          buttonLabel({
            size: ["100% - 8px", "default"],
            anchor_from: "top_left",
            anchor_to: "top_left",
            offset: [4, 2],
          }),
        ),
      ],
    ),
    list_header: panel(
      ["100%", 18],
      [
        c(
          "text",
          buttonLabel({
            font_type: FONT.title,
            color: COLOR.cyan,
            size: ["100% - 4px", "default"],
            anchor_from: "bottom_left",
            anchor_to: "bottom_left",
            offset: [2, -4],
          }),
        ),
        c("line", image(TEX("section_line"), ["100%", 2], { anchor_from: "bottom_left", anchor_to: "bottom_left" })),
      ],
    ),
    list_divider: panel(["100%", 7], [c("line", image(TEX("divider"), ["100% - 8px", 1]))]),

    /** row: [rarity strip][icon][two-line label][chevron] */
    row_content: panel(
      ["100%", "100%"],
      [
        c(
          "accent",
          image(TEX("row_accent"), ["100%", "100%"], { layer: 1, bindings: whenButton(has(T, FLAG.ACCENT)) }),
        ),
        ...rarityStrips([2, "100% - 8px"], { anchor_from: "left_middle", anchor_to: "left_middle", offset: [3, 0], layer: 3 }),
        c(
          "layout",
          stack(
            "horizontal",
            ["100% - 8px", "100%"],
            [
              c("lead", pad(4, "100%")),
              c("icon@dt_common.btn_icon_slot", { $slot_size: [24, "100%"], $icon_size: [20, 20] }),
              c("gap", pad(4, "100%")),
              c(
                "text_slot",
                panel(["fill", "100%"], [
                  c("text", buttonLabel({ size: ["100%", "default"], anchor_from: "left_middle", anchor_to: "left_middle" })),
                ]),
              ),
              c(
                "chevron_slot",
                panel([10, "100%"], [c("chevron", label(">", { color: COLOR.text2, size: ["default", "default"] }))]),
              ),
            ],
            { layer: 4, anchor_from: "center", anchor_to: "center" },
          ),
        ),
      ],
    ),

    /** action button: centered [icon] label */
    action_content: panel(
      ["100%", "100%"],
      [
        c(
          "row",
          stack(
            "horizontal",
            ["100%c", "100%"],
            [
              c("icon@dt_common.btn_icon_slot", { $slot_size: [18, "100%"], $icon_size: [14, 14] }),
              c("text_slot", panel(["100%c", "100%"], [c("text", buttonLabel({ size: ["default", "default"] }))])),
            ],
            { anchor_from: "center", anchor_to: "center", layer: 2 },
          ),
        ),
      ],
    ),

    /** chip / page button: centered label, selected overlay */
    chip_content: panel(
      ["100%", "100%"],
      [
        c(
          "selected",
          image(TEX("chip_selected"), ["100%", "100%"], { layer: 1, bindings: whenButton(has(T, FLAG.SELECTED)) }),
        ),
        c(
          "row",
          stack(
            "horizontal",
            ["100%c", "100%"],
            [
              c("icon@dt_common.btn_icon_slot", { $slot_size: [14, "100%"], $icon_size: [10, 10] }),
              c("text_slot", panel(["100%c", "100%"], [c("text", buttonLabel({ size: ["default", "default"] }))])),
            ],
            { anchor_from: "center", anchor_to: "center", layer: 2 },
          ),
        ),
      ],
    ),

    // ================================================================ DASHBOARD
    dashboard_body: stack(
      "horizontal",
      ["100%", "100%"],
      [
        c("sidebar@dt_forms.sidebar", {}),
        c("gap", pad(4, "100%")),
        c("tiles", panel(["fill", "100%"], [scroll("tiles_content")])),
      ],
    ),
    sidebar: panel(
      [SIZE.sidebar, "100%"],
      [
        c("bg", image(TEX("hero"), ["100%", "100%"], { layer: 1 })),
        c(
          "content",
          stack(
            "vertical",
            ["100% - 8px", "100% - 8px"],
            [
              c(
                "avatar",
                panel(
                  ["100%", SIZE.avatar],
                  [
                    c("halo", image(TEX(`glow_r2`), [56, 56], { layer: 1, alpha: 0.8 })),
                    c("player", {
                      type: "custom",
                      renderer: "live_player_renderer",
                      size: [40, SIZE.avatar - 2],
                      layer: 4,
                      anchor_from: "center",
                      anchor_to: "center",
                      property_bag: { "#look_at_cursor": true },
                    }),
                  ],
                ),
              ),
              c("gap", pad("100%", 3)),
              c("stats", panel(["100%", "fill"], [scroll("sidebar_stats")])),
            ],
            { layer: 2 },
          ),
        ),
      ],
    ),
    sidebar_stats: stack(
      "vertical",
      ["100% - 4px", "100%c"],
      [
        c(
          "text_panel",
          panel(["100%", "100%c"], [
            c(
              "text",
              label(BODY, { size: ["100%", "default"], anchor_from: "top_left", anchor_to: "top_left", bindings: [global(BODY)] }),
            ),
          ]),
        ),
      ],
      { anchor_from: "top_left", anchor_to: "top_left" },
    ),
    tiles_content: stack("vertical", ["100% - 6px", "100%c"], [c("grid", buttonsGrid("dt_forms.tile_cell"))], {
      anchor_from: "top_left",
      anchor_to: "top_left",
    }),
    tile_cell: panel(
      [SIZE.tile.w, SIZE.tile.h],
      [
        c("btn@dt_common.btn", {
          size: ["100% - 4px", "100% - 4px"],
          $t_default: TEX("tile_default"),
          $t_hover: TEX("tile_hover"),
          $t_pressed: TEX("tile_pressed"),
          $t_locked: TEX("tile_locked"),
          $btn_content: "dt_forms.tile_content",
        }),
      ],
      { bindings: whenButton(lacks(T, KIND.BACK)) },
    ),
    tile_content: panel(
      ["100%", "100%"],
      [
        c(
          "selected",
          image(TEX("tile_selected"), ["100%", "100%"], { layer: 1, bindings: whenButton(has(T, FLAG.SELECTED)) }),
        ),
        c(
          "icon@dt_common.btn_icon",
          { size: [24, 24], anchor_from: "top_middle", anchor_to: "top_middle", offset: [0, 6], layer: 3 },
        ),
        c(
          "badge",
          image(TEX("badge"), [8, 8], {
            anchor_from: "top_right",
            anchor_to: "top_right",
            offset: [-4, 4],
            layer: 4,
            bindings: whenButton(has(T, FLAG.ACCENT)),
          }),
        ),
        c(
          "text",
          buttonLabel({
            size: ["100% - 4px", "default"],
            anchor_from: "top_middle",
            anchor_to: "top_middle",
            offset: [0, 33],
            text_alignment: "center",
            layer: 3,
          }),
        ),
      ],
    ),

    // ================================================================ GRID
    grid_body: stack(
      "vertical",
      ["100%", "100%"],
      [
        c("intro", panel(["100%", "100%cm + 3px"], [
          c(
            "text",
            label(BODY, {
              size: ["100% - 4px", "default"],
              anchor_from: "top_left",
              anchor_to: "top_left",
              offset: [2, 0],
              color: COLOR.silver,
              bindings: [global(BODY)],
            }),
          ),
        ], { bindings: [global(BODY), view(notEmpty(BODY))] })),
        c("cards", panel(["100%", "fill"], [scroll("grid_content")])),
        c("gap", pad("100%", 3)),
        c("toolbar", panel(["100%", SIZE.toolbar], [
          c(
            "strip",
            stack("horizontal", ["100%c", "100%"], [], {
              anchor_from: "center",
              anchor_to: "center",
              ...buttonsFactory({ button: "@dt_forms.toolbar_entry" }),
            }),
          ),
        ])),
      ],
    ),
    grid_content: stack("vertical", ["100% - 6px", "100%c"], [c("grid", buttonsGrid("dt_forms.card_cell"))], {
      anchor_from: "top_left",
      anchor_to: "top_left",
    }),
    toolbar_entry: toolbarEntry(),
    card_cell: panel(
      [SIZE.card.w, SIZE.card.h],
      [
        c("btn@dt_common.btn", {
          size: ["100% - 4px", "100% - 4px"],
          $t_default: TEX("transparent"),
          $t_hover: TEX("card_hover"),
          $t_pressed: TEX("card_hover"),
          $t_locked: TEX("row_locked"),
          $state_layer: 3,
          $content_layer: 1,
          $btn_content: "dt_forms.card_content",
        }),
      ],
      { bindings: whenButton(ROWISH) },
    ),
    card_content: panel(
      ["100%", "100%"],
      [
        ...RARITY.map((marker, i) =>
          c(
            `frame_${i}`,
            image(TEX(`card_r${i}`), ["100%", "100%"], {
              layer: 1,
              bindings: whenButton(i === 0 ? or(has(T, marker), lacks(T, ...RARITY)) : has(T, marker)),
            }),
          ),
        ),
        ...RARITY.map((marker, i) =>
          c(
            `glow_${i}`,
            image(TEX(`glow_r${i}`), [44, 44], {
              anchor_from: "top_middle",
              anchor_to: "top_middle",
              offset: [0, 0],
              layer: 2,
              alpha: 0.9,
              bindings: whenButton(has(T, marker)),
            }),
          ),
        ),
        c(
          "selected",
          image(TEX("tile_selected"), ["100%", "100%"], { layer: 4, bindings: whenButton(has(T, FLAG.SELECTED)) }),
        ),
        c(
          "icon@dt_common.btn_icon",
          { size: [28, 28], anchor_from: "top_middle", anchor_to: "top_middle", offset: [0, 8], layer: 5 },
        ),
        c(
          "text",
          buttonLabel({
            size: ["100% - 6px", "default"],
            anchor_from: "bottom_middle",
            anchor_to: "bottom_middle",
            offset: [0, -4],
            text_alignment: "center",
            layer: 5,
          }),
        ),
      ],
    ),

    // ================================================================ DIALOG
    dialog_window: panel(
      ["100% - 24px", "100%cm"],
      [
        c("bg", image(TEX("window"), ["100%", "100%sm"], { layer: 1 })),
        c(
          "content",
          stack(
            "vertical",
            ["100% - 16px", "100%c"],
            [
              c("top", pad("100%", 7)),
              c(
                "head",
                panel(
                  ["100%", 18],
                  [
                    ...dialogToneIcons,
                    c(
                      "title",
                      label(TITLE, {
                        font_type: FONT.title,
                        size: ["100% - 44px", "default"],
                        anchor_from: "left_middle",
                        anchor_to: "left_middle",
                        offset: [21, 1],
                        layer: 2,
                        bindings: [global(TITLE)],
                      }),
                    ),
                    c("close@dt_common.close", {
                      size: [16, 16],
                      anchor_from: "right_middle",
                      anchor_to: "right_middle",
                    }),
                  ],
                ),
              ),
              c("gap_a", pad("100%", 4)),
              c("bars", panel(["100%", 1], dialogToneBars)),
              c("gap_b", pad("100%", 6)),
              c(
                "text_panel",
                panel(["100%", "100%c"], [
                  c(
                    "text",
                    label(BODY, {
                      size: ["100% - 4px", "default"],
                      anchor_from: "top_left",
                      anchor_to: "top_left",
                      offset: [2, 0],
                      bindings: [global(BODY)],
                    }),
                  ),
                ], { bindings: [global(BODY), view(notEmpty(BODY))] }),
              ),
              c("gap_c", pad("100%", 8)),
              c(
                "buttons",
                stack(
                  "vertical",
                  ["100%", "100%c"],
                  [],
                  buttonsFactory({
                    button: "@dt_forms.list_entry",
                    label: "@dt_forms.list_label",
                    header: "@dt_forms.list_header",
                    divider: "@dt_forms.list_divider",
                  }),
                ),
              ),
              c("bottom", pad("100%", 5)),
            ],
            { layer: 2, anchor_from: "top_middle", anchor_to: "top_middle" },
          ),
        ),
      ],
      { max_size: SIZE.dialogMax, layer: 1 },
    ),

    // ================================================================ MODAL (custom_form)
    custom_content: stack(
      "vertical",
      ["100% - 6px", "100%c"],
      [
        c("generated@server_form.generated_contents", {}),
        c("gap", pad("100%", 4)),
        c(
          "submit_slot",
          panel(["100%", SIZE.action + 2], [c("submit@dt_forms.submit_button", {})], {
            bindings: [global("#submit_button_visible", "#visible")],
          }),
        ),
      ],
      { anchor_from: "top_left", anchor_to: "top_left" },
    ),
    "submit_button@common.button": {
      size: ["100%", SIZE.action],
      anchor_from: "top_left",
      anchor_to: "top_left",
      $pressed_button_name: "button.submit_custom_form",
      locked_control: "",
      default_control: "default",
      hover_control: "hover",
      pressed_control: "pressed",
      controls: [
        c("default", image(TEX("btn_primary_default"), ["100%", "100%"], { layer: 1 })),
        c("hover", image(TEX("btn_primary_hover"), ["100%", "100%"], { layer: 1 })),
        c("pressed", image(TEX("btn_primary_pressed"), ["100%", "100%"], { layer: 1 })),
        c(
          "text",
          label("#submit_text", {
            size: ["default", "default"],
            layer: 2,
            bindings: [{ binding_name: "#submit_text", binding_condition: "once" }],
          }),
        ),
      ],
    },
  };
}

/** Modifications applied to the vanilla "server_form" namespace (RP/ui/server_form.json). */
export function serverFormOverrides(): Record<string, unknown> {
  const hideWhenOurs = {
    modifications: [
      {
        array_name: "bindings",
        operation: "insert_back",
        value: [global(TITLE), view(lacks(TITLE, MARK))],
      },
    ],
  };
  return {
    namespace: "server_form",
    main_screen_content: {
      // vanilla is [0, 0]; our root is percentage based
      size: ["100%", "100%"],
      modifications: [
        {
          array_name: "controls",
          operation: "insert_back",
          value: [
            {
              dt_server_form_factory: {
                type: "panel",
                size: ["100%", "100%"],
                factory: {
                  name: "server_form_factory",
                  control_ids: {
                    long_form: "@dt_forms.long_form_root",
                    custom_form: "@dt_forms.custom_form_root",
                  },
                },
              },
            },
          ],
        },
      ],
    },
    long_form: hideWhenOurs,
    custom_form: hideWhenOurs,
  };
}

// exported for lint cross-checks
export const FORM_MARKERS = { MARK, TEMPLATE, KIND, FLAG, RARITY, TONES, ALL_KINDS, RARITY_COLORS };
