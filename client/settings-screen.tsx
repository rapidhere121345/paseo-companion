import { useMemo } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import {
  useSettings,
  useTranslation,
  type PluginSurfaceProps,
} from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import {
  CHARACTER_IDS,
  resolveCharacterId,
  type CharacterId,
} from "../shared/characters";
import { companionSettings } from "../shared/settings";
import { CHARACTER_ASSETS } from "./assets/index";
import { messages } from "./i18n";

const PREVIEW_SIZE = 64;

export function CompanionSettingsScreen({ theme }: PluginSurfaceProps) {
  const { t } = useTranslation(messages);
  const settingsState = useSettings(companionSettings);

  const previewSources = useMemo(() => {
    const map = {} as Record<CharacterId, ImageSourcePropType>;
    for (const id of CHARACTER_IDS) {
      map[id] = { uri: CHARACTER_ASSETS[id].idleOpen };
    }
    return map;
  }, []);

  if (settingsState.status === "loading") {
    return (
      <View style={styles.container}>
        <SettingsSection title={t("settings.title")}>
          <SettingsCard>
            <SettingsRow label={t("settings.state.loading")} />
          </SettingsCard>
        </SettingsSection>
      </View>
    );
  }

  if (settingsState.status === "error") {
    return (
      <View style={styles.container}>
        <SettingsSection title={t("settings.title")}>
          <SettingsCard>
            <SettingsAction
              label={t("settings.state.errorTitle")}
              hint={settingsState.error}
              actionLabel={t("settings.state.reloadAction")}
              onPress={() => {
                void settingsState.reload();
              }}
            />
          </SettingsCard>
        </SettingsSection>
      </View>
    );
  }

  if (settingsState.status === "invalid") {
    return (
      <View style={styles.container}>
        <SettingsSection title={t("settings.title")}>
          <SettingsCard>
            <SettingsAction
              label={t("settings.state.invalidTitle")}
              hint={settingsState.error}
              error={settingsState.saveError}
              actionLabel={t("settings.state.resetAction")}
              disabled={settingsState.saving}
              onPress={() => {
                void settingsState.reset();
              }}
            />
          </SettingsCard>
        </SettingsSection>
      </View>
    );
  }

  const { values, revision, saving, saveError, save, reload } = settingsState;
  const activeCharacter = resolveCharacterId(values.character);

  const handleSelectCharacter = (nextCharacter: CharacterId) => {
    if (saving || nextCharacter === activeCharacter) {
      return;
    }
    void save({ ...values, character: nextCharacter }, revision);
  };

  return (
    <View style={styles.container}>
      {saveError ? (
        <SettingsSection title={t("settings.title")}>
          <SettingsCard>
            <SettingsAction
              label={t("settings.state.saveErrorTitle")}
              hint={saveError}
              actionLabel={t("settings.state.reloadAction")}
              disabled={saving}
              onPress={() => {
                void reload();
              }}
            />
          </SettingsCard>
        </SettingsSection>
      ) : null}

      <SettingsSection title={t("settings.character.sectionTitle")}>
        <SettingsCard>
          <SettingsRow
            label={t("settings.character.label")}
            hint={t("settings.character.hint")}
          />
          <View style={styles.characterGrid}>
            {CHARACTER_IDS.map((id) => {
              const selected = id === activeCharacter;
              const name = t(`characters.${id}.name`);
              const license = t(`characters.${id}.license`);
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: saving }}
                  accessibilityLabel={`${name} (${license})`}
                  disabled={saving}
                  onPress={() => handleSelectCharacter(id)}
                  style={({ pressed }) => [
                    styles.characterCard,
                    {
                      backgroundColor: selected ? theme.colors.surface2 : theme.colors.surface1,
                      borderColor: selected ? theme.colors.accent : theme.colors.border,
                      borderWidth: selected ? 2 : 1,
                      opacity: saving ? 0.6 : pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  <Image
                    source={previewSources[id]}
                    resizeMode="contain"
                    fadeDuration={0}
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                    style={styles.previewImage}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.characterName,
                      {
                        color: theme.colors.foreground,
                        fontWeight: selected ? "600" : "500",
                      },
                    ]}
                  >
                    {name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.characterLicense, { color: theme.colors.foregroundMuted }]}
                  >
                    {license}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title={t("settings.behavior.sectionTitle")}>
        <SettingsCard>
          <SettingsSwitch
            label={t("settings.animations.label")}
            hint={t("settings.animations.hint")}
            value={values.animations}
            disabled={saving}
            onValueChange={(next) => {
              void save({ ...values, animations: next }, revision);
            }}
          />
          <SettingsSwitch
            label={t("settings.celebrateCompletions.label")}
            hint={t("settings.celebrateCompletions.hint")}
            value={values.celebrateCompletions}
            disabled={saving}
            onValueChange={(next) => {
              void save({ ...values, celebrateCompletions: next }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 24,
    gap: 16,
  },
  characterGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 12,
  },
  characterCard: {
    flexGrow: 1,
    flexBasis: 100,
    minWidth: 96,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 6,
  },
  previewImage: {
    width: PREVIEW_SIZE,
    height: PREVIEW_SIZE,
  },
  characterName: {
    fontSize: 13,
    textAlign: "center",
  },
  characterLicense: {
    fontSize: 11,
    textAlign: "center",
  },
});
