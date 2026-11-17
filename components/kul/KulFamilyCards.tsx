// The three Kutumb cards that used to sit in the hub's unreachable "family" section and are mounted again in the Home
// section (2026-11-17): lineage with Tirtha place links, the family Yatra list, and family access (Leave Kutumb).
// Each card takes only the props it uses; this passes them all to each.
import { KulLineageCard, type KulLineageCardProps } from "@/components/kul/KulLineageCard";
import { KulYatraCard, type KulYatraCardProps } from "@/components/kul/KulYatraCard";
import { KulFamilyAccessCard, type KulFamilyAccessCardProps } from "@/components/kul/KulFamilyAccessCard";

export type KulFamilyCardsProps = KulLineageCardProps & KulYatraCardProps & KulFamilyAccessCardProps;

export function KulFamilyCards(props: KulFamilyCardsProps) {
  return (
    <>
      <KulLineageCard {...props} />
      <KulYatraCard {...props} />
      <KulFamilyAccessCard {...props} />
    </>
  );
}
