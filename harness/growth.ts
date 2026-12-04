// m300 preview: admin Growth tab = tracking and analysis only (the Supabase calls are answered by the screenshot script with real read-only numbers).
// Same CSS order as the real admin (adminApp.ts): shared/venue.css first, then admin2.css on top.
import { growthView } from '../src/venue/adminV2';
import '../src/venue/admin2.css';
location.hash = '#growth';
growthView();
