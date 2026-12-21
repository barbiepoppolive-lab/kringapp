// kringapp.com/mimg/<member id>-<key>.<ext> : a member's photo for the feed / People (m468); see _lib/imgget.js
import { serveImg } from '../_lib/imgget.js';
export const onRequestGet = (ctx) => serveImg('m', ctx);
