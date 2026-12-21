export type KulRole = "guardian" | "sadhak";
export type KulTaskType = "read" | "recite" | "practice" | "memorise";
export type KulEventType =
  | "birthday"
  | "anniversary"
  | "death_anniversary"
  | "puja"
  | "satsang"
  | "custom";
export type KulDateSystem = "gregorian" | "tithi";
/** Which time of day fixed a tithi date: the backend uses `afternoon` for death anniversaries (the yearly shraddha) and `sunrise` otherwise. */
export type KulTithiRule = "sunrise" | "afternoon";
export type KulPaksha = "shukla" | "krishna";
export type KulMonthSystem = "amanta" | "purnimanta";
export type KulTithi = {
  masa: number;
  paksha: KulPaksha;
  tithi: number;
  monthSystem: KulMonthSystem;
  masaIsAdhika: boolean;
};
