# Fasting-default review — 2026-11-29

Verdict: acceptable with the corrections below for these display defaults.
This is a source-based engineering/content review, not council ratification,
medical advice or approval of every existing ritual claim in vrat-data.ts.
No dates, occurrence eligibility or engine evaluator rules change.

- Generic and named non-Nirjala Ekadashi: fruit-based/non-grain food is an
  option, not a universal mandatory diet. The general guide explicitly defers
  to sampradaya and personal capacity. Named Nirjala Ekadashi retains its
  distinct classification; a label does not require every user to undertake it.
- Vaikunta Ekadashi: no universal waterless requirement is imposed. The guide
  already defers to the devotee's temple tradition/sampradaya.
- Sikh Puranmashi: explicitly no ritual fast. The earlier audit incorrectly
  called this dirty change Gurpurab; Gurpurab already had fastingType none.
  Both carry Sikh-scoped source metadata now.
- Uposatha: corrected ekbhukta (one meal) to partial, with explicit Theravada
  lay Eight-Precept wording. The rule concerns the period from noon until
  next dawn, not a universal one-meal requirement for all Buddhists.

Sources checked (paraphrased guidance; no rights claim over translations):

1. ISKCON Bangalore, Ekadashi Recipes:
   https://www.iskconbangalore.org/blog/ekadashi-recipes/
   Supports permitted non-grain foods in that Vaishnava setting, not every
   Hindu lineage or a prescription for every practitioner's capacity.
2. Sikh Missionary Society, Sikh Rehat Maryada:
   https://www.sikhmissionarysociety.org/sms/smssikhism/codeofconduct/
   Discusses Sikh conduct and rejection of ritual fasting.
3. Nanavara Thera, Uposatha Sila, translated by Bhikkhu Kantasilo:
   https://accesstoinsight.org/lib/authors/nanavara/uposatha.html
   Sixth-precept explanation distinguishes a permitted eating period from
   a one-meal limit. Guidance is scoped to this Theravada observance.

The corrected defaults and tradition/source metadata have direct tests.
Device presentation of the existing practice card has not been smoke-tested.
