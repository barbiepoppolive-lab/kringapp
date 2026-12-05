import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import kringRv7 from './scripts/postcss-rv7.cjs'

// kringRv7 (revamp 7 Dec): v8 gold/amber/green colours and box borders get an extra rule under html.rv7 (see the file)
export default {
  plugins: [tailwindcss(), autoprefixer(), kringRv7()],
}
