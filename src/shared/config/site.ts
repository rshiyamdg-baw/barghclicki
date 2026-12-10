const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL || 'https://barghclick.ir';
export const siteOrigin = configuredOrigin ? new URL(configuredOrigin) : undefined;

export const site = {
  brand: 'BARGHCLICK',
  brandFa: 'برق کلیک',
  // Populate only with verified company details. No fabricated contact endpoints.
  email: '',
  phone: '09126973288',
  phoneHref: 'tel:+989126973288',
};
