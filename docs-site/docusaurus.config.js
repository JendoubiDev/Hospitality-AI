/** @type {import('@docusaurus/types').DocusaurusConfig} */
module.exports = {
  title: 'Bedly / Hospitality-AI Docs',
  tagline: 'Documentation for the Bedly booking system (Hospitality-AI)',
  url: 'https://JendoubiDev.github.io',
  baseUrl: '/Hospitality-AI/',
  onBrokenLinks: 'warn',
  onBrokenMarkdownLinks: 'warn',
  favicon: 'img/favicon.ico',
  organizationName: 'JendoubiDev',
  projectName: 'Hospitality-AI',
  presets: [
    [
      '@docusaurus/preset-classic',
      {
        docs: {
          sidebarPath: require.resolve('./sidebars.js'),
          routeBasePath: '/',
        },
        theme: {
          customCss: require.resolve('./src/css/custom.css'),
        },
      },
    ],
  ],
};
