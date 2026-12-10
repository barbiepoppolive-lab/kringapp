import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import kringRv7 from './scripts/postcss-rv7.cjs'
import kringTouchfit from './scripts/postcss-touchfit.cjs'

// kringTouchfit (10 Dec): phones in "Desktop site" mode get the full-width app (see the file)
// kringRv7 (revamp 7 Dec): v8 gold/amber/green colours and box borders get an extra rule under html.rv7 (see the file)
export default {
  plugins: [tailwindcss(), autoprefixer(), kringRv7(), kringTouchfit()],
}
