/** Source-scoped display guidance; not an occurrence rule or council approval. */
export const EKADASHI_FASTING_GUIDANCE = {
  tradition: 'hindu',
  scope: 'Vaishnava non-grain fasting option; sampradaya and capacity dependent',
  sourceUrl: 'https://www.iskconbangalore.org/blog/ekadashi-recipes/',
};

export const SIKH_FASTING_GUIDANCE = {
  tradition: 'sikh',
  scope: 'Sikh observances do not prescribe a lunar or Gurpurab ritual fast',
  sourceUrl: 'https://www.sikhmissionarysociety.org/sms/smssikhism/codeofconduct/',
};

export const UPOSATHA_FASTING_GUIDANCE = {
  fastingType: 'partial' as const,
  fastingGuidance: {
    tradition: 'buddhist',
    scope: 'Theravada lay Eight-Precept observance; noon to next dawn',
    sourceUrl: 'https://accesstoinsight.org/lib/authors/nanavara/uposatha.html',
  },
};
