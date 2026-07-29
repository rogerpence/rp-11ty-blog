module.exports = {
  plugins: [
    require('postcss-import'), // Bundles your @import rules
    require('cssnano')({       // Minimizes your output CSS
      preset: 'default',
    }),
  ],
};
