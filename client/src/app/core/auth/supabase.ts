import { createClient } from '@supabase/supabase-js';
import { appConfig } from '@core/config/app-config';

const supabase = createClient(appConfig.supabaseUrl, appConfig.supabasePublishableKey);
export default supabase;
