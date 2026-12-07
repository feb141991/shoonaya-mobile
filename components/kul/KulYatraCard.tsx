// Split out of KulFamilySection (file-size split, AGENTS.md section 32, 2026-11-17). That section was unreachable since 27b0127 (2026-11-06); this card is mounted again in the Kutumb hub's Home section. The JSX is the original, unchanged.

import { Card } from "@/components/ui/Card";
import { SectionHeading, Choice, Field, ActionButton } from "@/components/kul/KulFormParts";
import { Text, View, ActivityIndicator } from "react-native";
import { TYPE, MIN_TOUCH_TARGET, RADII, FONTS, themeColor } from "@/lib/constants";
import { PressableSurface } from "@/components/ui/PressableSurface";
import Feather from "@expo/vector-icons/Feather";
import { formatDate } from "@/lib/kulScreenData";
import { type KulSnapshot, type KulLineage, type KulTirthaSearchResult } from "@/lib/kul";
import { type useRouter } from "expo-router";
import { type Dispatch, type SetStateAction } from "react";

export interface KulYatraCardProps {
  isDark: boolean;
  theme: ReturnType<typeof themeColor>;
  router: ReturnType<typeof useRouter>;
  snapshot: KulSnapshot;
  working: boolean;
  showLineageForm: boolean;
  lineageDraft: KulLineage | null;
  setLineageDraft: Dispatch<SetStateAction<KulLineage | null>>;
  tirthaQuery: string;
  setTirthaQuery: Dispatch<SetStateAction<string>>;
  tirthaSearchResults: KulTirthaSearchResult[];
  tirthaSearchLoading: boolean;
  yatraFilter: "wishlist" | "visited" | "all";
  setYatraFilter: Dispatch<SetStateAction<"wishlist" | "visited" | "all">>;
  openPlaceInTirtha: (placeId: string) => void;
  addSearchResultToYatra: (place: KulTirthaSearchResult) => Promise<void>;
  setYatraStatus: (placeId: string, status: "wishlist" | "visited") => void;
  removeYatraPlace: (placeId: string, name: string) => void;
}

export function KulYatraCard({
  isDark,
  theme,
  router,
  snapshot,
  working,
  showLineageForm,
  lineageDraft,
  setLineageDraft,
  tirthaQuery,
  setTirthaQuery,
  tirthaSearchResults,
  tirthaSearchLoading,
  yatraFilter,
  setYatraFilter,
  openPlaceInTirtha,
  addSearchResultToYatra,
  setYatraStatus,
  removeYatraPlace,
}: KulYatraCardProps) {
  return (
    <Card
      tone="auto"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.border,
        gap: 12,
      }}
    >
      <SectionHeading title="Family Yatra & Tirthas" theme={theme} />
      <Text style={{ ...TYPE.body, color: theme.dim }}>Build a shared pilgrimage list from the Tirtha catalog and record places your family has visited together.</Text>
      <Field accessibilityLabel="Search Tirtha catalog" value={tirthaQuery} onChangeText={setTirthaQuery} placeholder="Search temples, gurudwaras, viharas…" theme={theme} maxLength={80} />
      <ActionButton label="Browse nearby in Tirtha" icon="map-pin" secondary onPress={() => router.push("/(tabs)/tirtha")} theme={theme} isDark={isDark} />
      {tirthaSearchLoading ? <ActivityIndicator color={theme.brand} /> : null}
      {tirthaQuery.trim().length >= 2 && !tirthaSearchLoading && tirthaSearchResults.length === 0 ? <Text style={{ ...TYPE.caption, color: theme.dim }}>No catalog matches. Browse Tirtha to discover nearby places, then add one from its detail card.</Text> : null}
      {tirthaSearchResults.map((place) => {
        const added = snapshot.tirthaWishes.some((wish) => wish.placeId === place.id);
        return <View key={place.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: theme.borderSoft }}>
          <View style={{ flex: 1 }}>
            <Text style={{ ...TYPE.label, color: theme.text }}>{place.name}</Text>
            <Text style={{ ...TYPE.caption, color: theme.dim }}>{place.tradition}{place.deity ? ` · ${place.deity}` : ""}{place.address ? ` · ${place.address}` : ""}</Text>
          </View>
          {showLineageForm && lineageDraft ? <View style={{ gap: 3 }}>
            <PressableSurface accessibilityLabel={`Link ${place.name} as Kuldevi temple`} onPress={() => setLineageDraft((current) => current ? { ...current, kuldeviPlaceId: place.id, kuldeviName: current.kuldeviName || place.name } : current)} style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: "center" }}><Text style={{ ...TYPE.caption, color: theme.brand }}>Link Kuldevi</Text></PressableSurface>
            <PressableSurface accessibilityLabel={`Link ${place.name} as Kuldevta temple`} onPress={() => setLineageDraft((current) => current ? { ...current, kuldevtaPlaceId: place.id, kuldevtaName: current.kuldevtaName || place.name } : current)} style={{ minHeight: MIN_TOUCH_TARGET, justifyContent: "center" }}><Text style={{ ...TYPE.caption, color: theme.brand }}>Link Kuldevta</Text></PressableSurface>
          </View> : null}
          <PressableSurface accessibilityLabel={added ? `${place.name} is on family Yatra` : `Add ${place.name} to family Yatra`} disabled={added || working} onPress={() => void addSearchResultToYatra(place)} style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name={added ? "check" : "plus-circle"} size={20} color={theme.brand} /></PressableSurface>
        </View>;
      })}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
        <Choice label={`All · ${snapshot.tirthaWishes.length}`} selected={yatraFilter === "all"} onPress={() => setYatraFilter("all")} theme={theme} />
        <Choice label={`Wishlist · ${snapshot.tirthaWishes.filter((wish) => wish.status === "wishlist").length}`} selected={yatraFilter === "wishlist"} onPress={() => setYatraFilter("wishlist")} theme={theme} />
        <Choice label={`Visited · ${snapshot.tirthaWishes.filter((wish) => wish.status === "visited").length}`} selected={yatraFilter === "visited"} onPress={() => setYatraFilter("visited")} theme={theme} />
      </View>
      {snapshot.tirthaWishes.filter((wish) => yatraFilter === "all" || wish.status === yatraFilter).length ? snapshot.tirthaWishes.filter((wish) => yatraFilter === "all" || wish.status === yatraFilter).map((wish) => (
        <Card
          key={wish.id}
          tone="auto"
          style={{
            backgroundColor: theme.cardSoft,
            borderColor: theme.borderSoft,
            padding: 12,
            gap: 8,
            borderRadius: RADII.md,
          }}
        >
          <Text style={{ ...TYPE.label, color: theme.text, fontFamily: FONTS.serifBold }}>{wish.name}</Text>
          <Text style={{ ...TYPE.caption, color: theme.dim }}>{wish.tradition}{wish.deity ? ` · ${wish.deity}` : ""}{wish.status === "visited" && wish.visitedAt ? ` · Visited ${formatDate(wish.visitedAt)}` : " · On family wishlist"}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            <PressableSurface accessibilityLabel={`Open ${wish.name} in Tirtha`} onPress={() => openPlaceInTirtha(wish.placeId)} haptic="selection" style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, backgroundColor: theme.brandSoft, borderRadius: 12 }}><Feather name="map-pin" size={13} color={theme.brand} /><Text style={{ ...TYPE.caption, color: theme.brand, fontFamily: FONTS.sansSemiBold }}>Open in Tirtha</Text></PressableSurface>
            <PressableSurface accessibilityLabel={wish.status === "visited" ? `Move ${wish.name} to wishlist` : `Mark ${wish.name} visited`} onPress={() => setYatraStatus(wish.placeId, wish.status === "visited" ? "wishlist" : "visited")} haptic="selection" style={{ minHeight: MIN_TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 12 }}><Feather name={wish.status === "visited" ? "rotate-ccw" : "check-circle"} size={13} color={theme.brand} /><Text style={{ ...TYPE.caption, color: theme.text }}>{wish.status === "visited" ? "Wishlist" : "Mark visited"}</Text></PressableSurface>
            <PressableSurface accessibilityLabel={`Remove ${wish.name} from family Yatra`} onPress={() => removeYatraPlace(wish.placeId, wish.name)} style={{ minHeight: MIN_TOUCH_TARGET, width: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" }}><Feather name="trash-2" size={14} color={theme.dim} /></PressableSurface>
          </View>
        </Card>
      )) : <Text style={{ ...TYPE.body, color: theme.dim }}>Your family Yatra list is empty. Search the catalog or add a temple from Tirtha.</Text>}
    </Card>
  );
}
