import {
  CommandPermissionLevel,
  type CustomCommand,
  type CustomCommandOrigin,
  CustomCommandParamType,
  type CustomCommandRegistry,
  type CustomCommandResult,
  CustomCommandStatus,
  Player,
  system,
} from "@minecraft/server";
import { getApp } from "./app";
import { log } from "./core/log";
import { CURRENCIES, CURRENCY_IDS, type CurrencyId, isCurrencyId } from "./economy/currencies";
import { t } from "./lang/i18n";
import { adminScreen } from "./screens/admin";
import { inboxScreen } from "./screens/inbox";
import { payScreen } from "./screens/pay";
import { settingsScreen } from "./screens/settings";
import { walletScreen } from "./screens/wallet";
import { openTerminal } from "./session";
import { TONE } from "./ui/protocol";
import { SOUND } from "./ui/sound";

/**
 * Slash commands (/dt:...). Registered during startup; callbacks run in a
 * restricted context, so the real work is deferred to the next tick with
 * system.run. Commands never need cheats: they only open screens or change
 * the caller's own settings, and every action is validated server-side.
 */
const ENUM_CURRENCY = "dt:currency";
const ENUM_UI = "dt:ui_mode";
const ENUM_SWITCH = "dt:switch";

const TRANSFERABLE = CURRENCY_IDS.filter((c) => CURRENCIES[c].transferable);

const base = { permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false } as const;

export function registerCommands(registry: CustomCommandRegistry): void {
  registry.registerEnum(ENUM_CURRENCY, [...TRANSFERABLE]);
  registry.registerEnum(ENUM_UI, ["premium", "classic"]);
  registry.registerEnum(ENUM_SWITCH, ["on", "off"]);

  command(registry, { name: "dt:menu", description: "Open the Multiverse Terminal dashboard." }, (player) =>
    openTerminal(player),
  );
  command(registry, { name: "dt:wallet", description: "Open your wallet." }, (player) =>
    openTerminal(player, walletScreen),
  );
  command(registry, { name: "dt:inbox", description: "Read your notifications." }, (player) =>
    openTerminal(player, (ctx) => inboxScreen()(ctx)),
  );
  command(registry, { name: "dt:settings", description: "Change your Dimensional Trader settings." }, (player) =>
    openTerminal(player, settingsScreen),
  );
  command(registry, { name: "dt:admin", description: "Open the Dimensional Trader admin console (operators)." }, (player) =>
    openTerminal(player, adminScreen),
  );

  command(
    registry,
    {
      name: "dt:pay",
      description: "Send money to a player. Opens the confirmation screen.",
      mandatoryParameters: [
        { name: "player", type: CustomCommandParamType.PlayerSelector },
        { name: "amount", type: CustomCommandParamType.Integer },
      ],
      optionalParameters: [{ name: ENUM_CURRENCY, type: CustomCommandParamType.Enum }],
    },
    (player, targets: unknown, amount: unknown, currency: unknown) => {
      const list = Array.isArray(targets) ? targets.filter((p): p is Player => p instanceof Player) : [];
      const target = list[0];
      if (list.length !== 1 || !target) {
        player.sendMessage(t("cmd.pay.one_target"));
        return;
      }
      const c: CurrencyId = isCurrencyId(currency) ? currency : "cr";
      const value = typeof amount === "number" && Number.isFinite(amount) ? Math.trunc(amount) : 0;
      openTerminal(player, (ctx) => payScreen({ to: target.id, amount: String(value), currency: c, review: true })(ctx), {
        standalone: true,
      });
    },
  );

  command(
    registry,
    {
      name: "dt:ui",
      description: "Switch between premium and classic menus.",
      mandatoryParameters: [{ name: ENUM_UI, type: CustomCommandParamType.Enum }],
    },
    (player, mode: unknown) => {
      const app = getApp();
      if (!app) return;
      const classic = mode === "classic";
      app.players.updateSettings(player.id, { classic });
      app.bus.emit("settings.changed", { playerId: player.id });
      app.hud.toast(player.id, {
        tone: TONE.SUCCESS,
        title: classic ? t("cmd.ui.classic") : t("cmd.ui.premium"),
        sound: SOUND.success,
      });
    },
  );

  command(
    registry,
    {
      name: "dt:hud",
      description: "Show or hide the wallet on screen.",
      mandatoryParameters: [{ name: ENUM_SWITCH, type: CustomCommandParamType.Enum }],
    },
    (player, state: unknown) => {
      const app = getApp();
      if (!app) return;
      const on = state !== "off";
      app.players.updateSettings(player.id, { hud: on });
      app.bus.emit("settings.changed", { playerId: player.id });
      player.sendMessage(on ? t("cmd.hud.on") : t("cmd.hud.off"));
    },
  );
}

type Spec = Pick<CustomCommand, "name" | "description" | "mandatoryParameters" | "optionalParameters">;

/** Registers a player-only command whose body runs on the next tick. */
function command(
  registry: CustomCommandRegistry,
  spec: Spec,
  run: (player: Player, ...args: unknown[]) => void,
): void {
  registry.registerCommand({ ...base, ...spec }, (origin: CustomCommandOrigin, ...args: unknown[]): CustomCommandResult => {
    const entity = origin.initiator ?? origin.sourceEntity;
    if (!(entity instanceof Player)) {
      return { status: CustomCommandStatus.Failure, message: "This command can only be used by a player." };
    }
    system.run(() => {
      try {
        if (!entity.isValid) return;
        if (!getApp()) {
          entity.sendMessage(t("app.loading"));
          return;
        }
        run(entity, ...args);
      } catch (e) {
        log.error(`command /${spec.name} failed`, e);
      }
    });
    return { status: CustomCommandStatus.Success };
  });
}
