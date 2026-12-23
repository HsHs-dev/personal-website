/** Who the site is about, for the pages that say so and for search engines (src/content/metadata.ts). */
export const me = {
  name: 'Hassan Siddig Mahmoud',
  otherNames: ['Hassan Siddig', 'Hassan Mahmoud', 'HsHs-dev'],
  email: 'officialhassansmail@gmail.com',
  /** My other houses, in the order of the bells on the contact page. */
  links: { github: 'https://github.com/HsHs-dev', linkedin: 'https://linkedin.com/in/hshsdev/', x: 'https://x.com/Hshs_dev', instagram: 'https://www.instagram.com/hs.2k3/' },
};

/** The language of a title, for screen readers: my Arabic books are read in Arabic. The rest of the site is English. */
export const langOf = (text: string) => (/[\u0600-\u06ff]/.test(text) ? 'ar' : undefined);
