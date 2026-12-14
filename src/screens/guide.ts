import { type LangKey, raw, t } from "../lang/i18n";
import { go, type Screen } from "../ui/navigator";
import { TEMPLATE, TONE } from "../ui/protocol";
import { Menu } from "../ui/screen";
import { icon, type IconName } from "../ui/theme";
import { VERSION } from "../version";

interface Topic {
  title: LangKey;
  sub: LangKey;
  body: LangKey;
  icon: IconName;
  args?: () => string[];
}

const TOPICS: readonly Topic[] = [
  { title: "guide.start.title", sub: "guide.start.sub", body: "guide.start.body", icon: "logo" },
  { title: "guide.currency.title", sub: "guide.currency.sub", body: "guide.currency.body", icon: "wallet" },
  { title: "guide.pay.title", sub: "guide.pay.sub", body: "guide.pay.body", icon: "send" },
  { title: "guide.inbox.title", sub: "guide.inbox.sub", body: "guide.inbox.body", icon: "notifications" },
  { title: "guide.hud.title", sub: "guide.hud.sub", body: "guide.hud.body", icon: "eye" },
  { title: "guide.commands.title", sub: "guide.commands.sub", body: "guide.commands.body", icon: "items" },
  { title: "guide.about.title", sub: "guide.about.sub", body: "guide.about.body", icon: "info", args: () => [VERSION] },
];

/** In-game guide: one dialog per topic. */
export const guideScreen: Screen = async (ctx) => {
  const menu = new Menu(TEMPLATE.LIST, t("ui.guide.title")).body(t("ui.guide.body"));
  for (const topic of TOPICS) {
    menu.row({ title: t(topic.title), sub: t(topic.sub), icon: icon(topic.icon) }, () => go.push(topicScreen(topic)));
  }
  return menu.show(ctx);
};

function topicScreen(topic: Topic): Screen {
  return (ctx) => {
    const body = t(topic.body, ...(topic.args?.() ?? []));
    // the About page opens with the add-on name and tagline
    const parts = topic.title === "guide.about.title" ? [raw("§l§b", t("app.name"), "§r\n§f", t("app.tagline"), "§r\n"), body] : [body];
    return new Menu(TEMPLATE.DIALOG, t(topic.title), TONE.INFO)
      .body(...parts)
      .primary(t("ui.common.ok"), () => go.back)
      .show(ctx);
  };
}
