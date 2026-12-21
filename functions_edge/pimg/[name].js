// kringapp.com/pimg/<post id>-<hash>.<ext> : a photo post's picture for the member feed (m468); see _lib/imgget.js
import { serveImg } from '../_lib/imgget.js';
export const onRequestGet = (ctx) => serveImg('p', ctx);
