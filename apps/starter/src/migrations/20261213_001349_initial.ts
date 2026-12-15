import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum_users_relationships_type" AS ENUM('spouse', 'parent', 'children', 'sibling', 'relatedTo', 'colleague', 'knows', 'handles-affairs', 'affairs-handled-by');
  CREATE TYPE "public"."enum_users_relationship_invitations_type" AS ENUM('spouse', 'parent', 'children', 'sibling', 'relatedTo');
  CREATE TYPE "public"."enum_users_emails_provider" AS ENUM('google', 'apple');
  CREATE TYPE "public"."enum_users_addresses_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_users_preferred_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum_users_timezone" AS ENUM('Africa/Abidjan', 'Africa/Accra', 'Africa/Addis_Ababa', 'Africa/Algiers', 'Africa/Asmera', 'Africa/Bamako', 'Africa/Bangui', 'Africa/Banjul', 'Africa/Bissau', 'Africa/Blantyre', 'Africa/Brazzaville', 'Africa/Bujumbura', 'Africa/Cairo', 'Africa/Casablanca', 'Africa/Ceuta', 'Africa/Conakry', 'Africa/Dakar', 'Africa/Dar_es_Salaam', 'Africa/Djibouti', 'Africa/Douala', 'Africa/El_Aaiun', 'Africa/Freetown', 'Africa/Gaborone', 'Africa/Harare', 'Africa/Johannesburg', 'Africa/Juba', 'Africa/Kampala', 'Africa/Khartoum', 'Africa/Kigali', 'Africa/Kinshasa', 'Africa/Lagos', 'Africa/Libreville', 'Africa/Lome', 'Africa/Luanda', 'Africa/Lubumbashi', 'Africa/Lusaka', 'Africa/Malabo', 'Africa/Maputo', 'Africa/Maseru', 'Africa/Mbabane', 'Africa/Mogadishu', 'Africa/Monrovia', 'Africa/Nairobi', 'Africa/Ndjamena', 'Africa/Niamey', 'Africa/Nouakchott', 'Africa/Ouagadougou', 'Africa/Porto-Novo', 'Africa/Sao_Tome', 'Africa/Tripoli', 'Africa/Tunis', 'Africa/Windhoek', 'America/Adak', 'America/Anchorage', 'America/Anguilla', 'America/Antigua', 'America/Araguaina', 'America/Argentina/La_Rioja', 'America/Argentina/Rio_Gallegos', 'America/Argentina/Salta', 'America/Argentina/San_Juan', 'America/Argentina/San_Luis', 'America/Argentina/Tucuman', 'America/Argentina/Ushuaia', 'America/Aruba', 'America/Asuncion', 'America/Bahia', 'America/Bahia_Banderas', 'America/Barbados', 'America/Belem', 'America/Belize', 'America/Blanc-Sablon', 'America/Boa_Vista', 'America/Bogota', 'America/Boise', 'America/Buenos_Aires', 'America/Cambridge_Bay', 'America/Campo_Grande', 'America/Cancun', 'America/Caracas', 'America/Catamarca', 'America/Cayenne', 'America/Cayman', 'America/Chicago', 'America/Chihuahua', 'America/Ciudad_Juarez', 'America/Coral_Harbour', 'America/Cordoba', 'America/Costa_Rica', 'America/Coyhaique', 'America/Creston', 'America/Cuiaba', 'America/Curacao', 'America/Danmarkshavn', 'America/Dawson', 'America/Dawson_Creek', 'America/Denver', 'America/Detroit', 'America/Dominica', 'America/Edmonton', 'America/Eirunepe', 'America/El_Salvador', 'America/Fort_Nelson', 'America/Fortaleza', 'America/Glace_Bay', 'America/Godthab', 'America/Goose_Bay', 'America/Grand_Turk', 'America/Grenada', 'America/Guadeloupe', 'America/Guatemala', 'America/Guayaquil', 'America/Guyana', 'America/Halifax', 'America/Havana', 'America/Hermosillo', 'America/Indiana/Knox', 'America/Indiana/Marengo', 'America/Indiana/Petersburg', 'America/Indiana/Tell_City', 'America/Indiana/Vevay', 'America/Indiana/Vincennes', 'America/Indiana/Winamac', 'America/Indianapolis', 'America/Inuvik', 'America/Iqaluit', 'America/Jamaica', 'America/Jujuy', 'America/Juneau', 'America/Kentucky/Monticello', 'America/Kralendijk', 'America/La_Paz', 'America/Lima', 'America/Los_Angeles', 'America/Louisville', 'America/Lower_Princes', 'America/Maceio', 'America/Managua', 'America/Manaus', 'America/Marigot', 'America/Martinique', 'America/Matamoros', 'America/Mazatlan', 'America/Mendoza', 'America/Menominee', 'America/Merida', 'America/Metlakatla', 'America/Mexico_City', 'America/Miquelon', 'America/Moncton', 'America/Monterrey', 'America/Montevideo', 'America/Montserrat', 'America/Nassau', 'America/New_York', 'America/Nome', 'America/Noronha', 'America/North_Dakota/Beulah', 'America/North_Dakota/Center', 'America/North_Dakota/New_Salem', 'America/Ojinaga', 'America/Panama', 'America/Paramaribo', 'America/Phoenix', 'America/Port-au-Prince', 'America/Port_of_Spain', 'America/Porto_Velho', 'America/Puerto_Rico', 'America/Punta_Arenas', 'America/Rankin_Inlet', 'America/Recife', 'America/Regina', 'America/Resolute', 'America/Rio_Branco', 'America/Santarem', 'America/Santiago', 'America/Santo_Domingo', 'America/Sao_Paulo', 'America/Scoresbysund', 'America/Sitka', 'America/St_Barthelemy', 'America/St_Johns', 'America/St_Kitts', 'America/St_Lucia', 'America/St_Thomas', 'America/St_Vincent', 'America/Swift_Current', 'America/Tegucigalpa', 'America/Thule', 'America/Tijuana', 'America/Toronto', 'America/Tortola', 'America/Vancouver', 'America/Whitehorse', 'America/Winnipeg', 'America/Yakutat', 'Antarctica/Casey', 'Antarctica/Davis', 'Antarctica/DumontDUrville', 'Antarctica/Macquarie', 'Antarctica/Mawson', 'Antarctica/McMurdo', 'Antarctica/Palmer', 'Antarctica/Rothera', 'Antarctica/Syowa', 'Antarctica/Troll', 'Antarctica/Vostok', 'Arctic/Longyearbyen', 'Asia/Aden', 'Asia/Almaty', 'Asia/Amman', 'Asia/Anadyr', 'Asia/Aqtau', 'Asia/Aqtobe', 'Asia/Ashgabat', 'Asia/Atyrau', 'Asia/Baghdad', 'Asia/Bahrain', 'Asia/Baku', 'Asia/Bangkok', 'Asia/Barnaul', 'Asia/Beirut', 'Asia/Bishkek', 'Asia/Brunei', 'Asia/Calcutta', 'Asia/Chita', 'Asia/Colombo', 'Asia/Damascus', 'Asia/Dhaka', 'Asia/Dili', 'Asia/Dubai', 'Asia/Dushanbe', 'Asia/Famagusta', 'Asia/Gaza', 'Asia/Hebron', 'Asia/Hong_Kong', 'Asia/Hovd', 'Asia/Irkutsk', 'Asia/Jakarta', 'Asia/Jayapura', 'Asia/Jerusalem', 'Asia/Kabul', 'Asia/Kamchatka', 'Asia/Karachi', 'Asia/Katmandu', 'Asia/Khandyga', 'Asia/Krasnoyarsk', 'Asia/Kuala_Lumpur', 'Asia/Kuching', 'Asia/Kuwait', 'Asia/Macau', 'Asia/Magadan', 'Asia/Makassar', 'Asia/Manila', 'Asia/Muscat', 'Asia/Nicosia', 'Asia/Novokuznetsk', 'Asia/Novosibirsk', 'Asia/Omsk', 'Asia/Oral', 'Asia/Phnom_Penh', 'Asia/Pontianak', 'Asia/Pyongyang', 'Asia/Qatar', 'Asia/Qostanay', 'Asia/Qyzylorda', 'Asia/Rangoon', 'Asia/Riyadh', 'Asia/Saigon', 'Asia/Sakhalin', 'Asia/Samarkand', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Srednekolymsk', 'Asia/Taipei', 'Asia/Tashkent', 'Asia/Tbilisi', 'Asia/Tehran', 'Asia/Thimphu', 'Asia/Tokyo', 'Asia/Tomsk', 'Asia/Ulaanbaatar', 'Asia/Urumqi', 'Asia/Ust-Nera', 'Asia/Vientiane', 'Asia/Vladivostok', 'Asia/Yakutsk', 'Asia/Yekaterinburg', 'Asia/Yerevan', 'Atlantic/Azores', 'Atlantic/Bermuda', 'Atlantic/Canary', 'Atlantic/Cape_Verde', 'Atlantic/Faeroe', 'Atlantic/Madeira', 'Atlantic/Reykjavik', 'Atlantic/South_Georgia', 'Atlantic/St_Helena', 'Atlantic/Stanley', 'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Broken_Hill', 'Australia/Darwin', 'Australia/Eucla', 'Australia/Hobart', 'Australia/Lindeman', 'Australia/Lord_Howe', 'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney', 'Europe/Amsterdam', 'Europe/Andorra', 'Europe/Astrakhan', 'Europe/Athens', 'Europe/Belgrade', 'Europe/Berlin', 'Europe/Bratislava', 'Europe/Brussels', 'Europe/Bucharest', 'Europe/Budapest', 'Europe/Busingen', 'Europe/Chisinau', 'Europe/Copenhagen', 'Europe/Dublin', 'Europe/Gibraltar', 'Europe/Guernsey', 'Europe/Helsinki', 'Europe/Isle_of_Man', 'Europe/Istanbul', 'Europe/Jersey', 'Europe/Kaliningrad', 'Europe/Kiev', 'Europe/Kirov', 'Europe/Lisbon', 'Europe/Ljubljana', 'Europe/London', 'Europe/Luxembourg', 'Europe/Madrid', 'Europe/Malta', 'Europe/Mariehamn', 'Europe/Minsk', 'Europe/Monaco', 'Europe/Moscow', 'Europe/Oslo', 'Europe/Paris', 'Europe/Podgorica', 'Europe/Prague', 'Europe/Riga', 'Europe/Rome', 'Europe/Samara', 'Europe/San_Marino', 'Europe/Sarajevo', 'Europe/Saratov', 'Europe/Simferopol', 'Europe/Skopje', 'Europe/Sofia', 'Europe/Stockholm', 'Europe/Tallinn', 'Europe/Tirane', 'Europe/Ulyanovsk', 'Europe/Vaduz', 'Europe/Vatican', 'Europe/Vienna', 'Europe/Vilnius', 'Europe/Volgograd', 'Europe/Warsaw', 'Europe/Zagreb', 'Europe/Zurich', 'Indian/Antananarivo', 'Indian/Chagos', 'Indian/Christmas', 'Indian/Cocos', 'Indian/Comoro', 'Indian/Kerguelen', 'Indian/Mahe', 'Indian/Maldives', 'Indian/Mauritius', 'Indian/Mayotte', 'Indian/Reunion', 'Pacific/Apia', 'Pacific/Auckland', 'Pacific/Bougainville', 'Pacific/Chatham', 'Pacific/Easter', 'Pacific/Efate', 'Pacific/Enderbury', 'Pacific/Fakaofo', 'Pacific/Fiji', 'Pacific/Funafuti', 'Pacific/Galapagos', 'Pacific/Gambier', 'Pacific/Guadalcanal', 'Pacific/Guam', 'Pacific/Honolulu', 'Pacific/Kiritimati', 'Pacific/Kosrae', 'Pacific/Kwajalein', 'Pacific/Majuro', 'Pacific/Marquesas', 'Pacific/Midway', 'Pacific/Nauru', 'Pacific/Niue', 'Pacific/Norfolk', 'Pacific/Noumea', 'Pacific/Pago_Pago', 'Pacific/Palau', 'Pacific/Pitcairn', 'Pacific/Ponape', 'Pacific/Port_Moresby', 'Pacific/Rarotonga', 'Pacific/Saipan', 'Pacific/Tahiti', 'Pacific/Tarawa', 'Pacific/Tongatapu', 'Pacific/Truk', 'Pacific/Wake', 'Pacific/Wallis', 'UTC');
  CREATE TYPE "public"."enum_users_locale_reset_from" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum_users_two_factor_otp_channel" AS ENUM('email', 'sms');
  CREATE TYPE "public"."enum_users_theme" AS ENUM('system', 'light', 'dark');
  CREATE TYPE "public"."enum_users_honorific_prefix" AS ENUM('mr', 'mrs', 'ms', 'dr', 'rev', 'prof');
  CREATE TYPE "public"."enum_users_honorific_suffix" AS ENUM('jr', 'sr', 'phd');
  CREATE TYPE "public"."enum_users_pronouns" AS ENUM('he-him', 'she-her', 'they-them');
  CREATE TYPE "public"."enum_users_gender" AS ENUM('female', 'male', 'other', 'prefer-not-to-say');
  CREATE TYPE "public"."enum_user_documents_category" AS ENUM('general', 'tax-receipt');
  CREATE TYPE "public"."enum_user_journal_event" AS ENUM('closure-requested', 'closed', 'restored', 'erasure-requested', 'erasure-warned', 'erased', 'email-changed', 'email-added', 'phone-verified', 'phone-changed', 'roles-changed', 'relationship-changed', 'memorialized', 'records-reassigned', 'age-restricted', 'age-restriction-lifted', 'age-refused', 'sar-answered', 'terms-accepted', 'tiers-changed', 'two-factor-reset', 'other');
  CREATE TYPE "public"."enum_user_merge_requests_status" AS ENUM('pending', 'confirmed', 'completed', 'cancelled', 'expired');
  CREATE TYPE "public"."enum_incoming_payments_allocations_kind" AS ENUM('settle', 'create', 'attach');
  CREATE TYPE "public"."enum_incoming_payments_kind" AS ENUM('payment', 'refund');
  CREATE TYPE "public"."enum_incoming_payments_status" AS ENUM('unmatched', 'suggested', 'allocated', 'ignored');
  CREATE TYPE "public"."enum_incoming_payments_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_incoming_payments_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_incoming_payments_allocated_rule" AS ENUM('reported-reference');
  CREATE TYPE "public"."enum_payer_pairings_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_payment_reports_status" AS ENUM('open', 'settled', 'withdrawn', 'closed');
  CREATE TYPE "public"."enum_payment_reports_method" AS ENUM('zelle', 'check');
  CREATE TYPE "public"."enum_payment_reports_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_pages_hero_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_hero_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_pages_blocks_cta_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_cta_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_pages_blocks_content_columns_size" AS ENUM('oneQuarter', 'oneThird', 'half', 'twoThirds', 'threeQuarters', 'full');
  CREATE TYPE "public"."enum_pages_blocks_content_columns_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_content_columns_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_pages_blocks_gallery_columns" AS ENUM('2', '3', '4');
  CREATE TYPE "public"."enum_pages_blocks_listing_filters_posts_kind" AS ENUM('article', 'announcement', 'report');
  CREATE TYPE "public"."enum_pages_blocks_listing_filters_places_kind" AS ENUM('building', 'campus', 'town', 'city');
  CREATE TYPE "public"."enum_pages_blocks_listing_filters_facilities_kind" AS ENUM('hall', 'building', 'room', 'shop');
  CREATE TYPE "public"."enum_pages_blocks_listing_source" AS ENUM('collection', 'selection', 'children');
  CREATE TYPE "public"."enum_pages_blocks_listing_sort" AS ENUM('default', 'newest', 'oldest', 'title');
  CREATE TYPE "public"."enum_pages_hero_type" AS ENUM('none', 'highImpact', 'mediumImpact', 'lowImpact');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum__pages_v_blocks_cta_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_cta_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum__pages_v_blocks_content_columns_size" AS ENUM('oneQuarter', 'oneThird', 'half', 'twoThirds', 'threeQuarters', 'full');
  CREATE TYPE "public"."enum__pages_v_blocks_content_columns_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_content_columns_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum__pages_v_blocks_gallery_columns" AS ENUM('2', '3', '4');
  CREATE TYPE "public"."enum__pages_v_blocks_listing_filters_posts_kind" AS ENUM('article', 'announcement', 'report');
  CREATE TYPE "public"."enum__pages_v_blocks_listing_filters_places_kind" AS ENUM('building', 'campus', 'town', 'city');
  CREATE TYPE "public"."enum__pages_v_blocks_listing_filters_facilities_kind" AS ENUM('hall', 'building', 'room', 'shop');
  CREATE TYPE "public"."enum__pages_v_blocks_listing_source" AS ENUM('collection', 'selection', 'children');
  CREATE TYPE "public"."enum__pages_v_blocks_listing_sort" AS ENUM('default', 'newest', 'oldest', 'title');
  CREATE TYPE "public"."enum__pages_v_version_hero_type" AS ENUM('none', 'highImpact', 'mediumImpact', 'lowImpact');
  CREATE TYPE "public"."enum__pages_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_posts_newsletter_visibility" AS ENUM('both', 'web', 'email');
  CREATE TYPE "public"."enum_posts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__posts_v_version_newsletter_visibility" AS ENUM('both', 'web', 'email');
  CREATE TYPE "public"."enum__posts_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__posts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_tags_newsletter_frequency" AS ENUM('immediate', 'daily', 'weekly');
  CREATE TYPE "public"."enum_legal_documents_type" AS ENUM('terms', 'privacy', 'cookies', 'other');
  CREATE TYPE "public"."enum_legal_documents_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__legal_documents_v_version_type" AS ENUM('terms', 'privacy', 'cookies', 'other');
  CREATE TYPE "public"."enum__legal_documents_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__legal_documents_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_albums_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__albums_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__albums_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_album_photos_people" AS ENUM('none', 'adults', 'minors');
  CREATE TYPE "public"."enum_album_photos_review_status" AS ENUM('pending', 'approved', 'withheld');
  CREATE TYPE "public"."enum_biographies_name_language" AS ENUM('fr', 'el', 'ar');
  CREATE TYPE "public"."enum_biographies_born_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum_biographies_died_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum_biographies_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum_biographies_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__biographies_v_version_name_language" AS ENUM('fr', 'el', 'ar');
  CREATE TYPE "public"."enum__biographies_v_version_born_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum__biographies_v_version_died_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum__biographies_v_version_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum__biographies_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__biographies_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_places_kind" AS ENUM('building', 'campus', 'town', 'city');
  CREATE TYPE "public"."enum_places_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum_places_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__places_v_version_kind" AS ENUM('building', 'campus', 'town', 'city');
  CREATE TYPE "public"."enum__places_v_version_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum__places_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__places_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_facilities_hours_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum_facilities_kind" AS ENUM('hall', 'building', 'room', 'shop');
  CREATE TYPE "public"."enum_facilities_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum_facilities_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__facilities_v_version_hours_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum__facilities_v_version_kind" AS ENUM('hall', 'building', 'room', 'shop');
  CREATE TYPE "public"."enum__facilities_v_version_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum__facilities_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__facilities_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_timeline_entries_when_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum_timeline_entries_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum_timeline_entries_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__timeline_entries_v_version_when_precision" AS ENUM('day', 'month', 'year');
  CREATE TYPE "public"."enum__timeline_entries_v_version_link_type" AS ENUM('none', 'page', 'url');
  CREATE TYPE "public"."enum__timeline_entries_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__timeline_entries_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_quotes_original_language" AS ENUM('fr', 'el', 'ar');
  CREATE TYPE "public"."enum_quotes_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__quotes_v_version_original_language" AS ENUM('fr', 'el', 'ar');
  CREATE TYPE "public"."enum__quotes_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__quotes_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_redirects_to_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_redirects_type" AS ENUM('307', '308');
  CREATE TYPE "public"."enum_redirects_origin" AS ENUM('editor', 'automatic');
  CREATE TYPE "public"."enum_forms_confirmation_type" AS ENUM('message', 'redirect');
  CREATE TYPE "public"."enum_forms_keep_for" AS ENUM('30', '90', '180', '365', '730', 'forever');
  CREATE TYPE "public"."enum_publications_provenance" AS ENUM('authored', 'digitized');
  CREATE TYPE "public"."enum_publications_access" AS ENUM('public', 'member', 'restricted');
  CREATE TYPE "public"."enum_publications_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__publications_v_version_provenance" AS ENUM('authored', 'digitized');
  CREATE TYPE "public"."enum__publications_v_version_access" AS ENUM('public', 'member', 'restricted');
  CREATE TYPE "public"."enum__publications_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__publications_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_publication_entries_provenance" AS ENUM('authored', 'extracted');
  CREATE TYPE "public"."enum_publication_entries_access" AS ENUM('public', 'member', 'restricted');
  CREATE TYPE "public"."enum_publication_entries_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__publication_entries_v_version_provenance" AS ENUM('authored', 'extracted');
  CREATE TYPE "public"."enum__publication_entries_v_version_access" AS ENUM('public', 'member', 'restricted');
  CREATE TYPE "public"."enum__publication_entries_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__publication_entries_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_publication_files_kind" AS ENUM('epub', 'original');
  CREATE TYPE "public"."enum_publication_files_access" AS ENUM('public', 'member', 'restricted');
  CREATE TYPE "public"."enum_locations_hours_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum_locations_time_zone" AS ENUM('Pacific/Midway', 'Pacific/Niue', 'Pacific/Honolulu', 'Pacific/Rarotonga', 'America/Anchorage', 'Pacific/Gambier', 'America/Los_Angeles', 'America/Tijuana', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Guatemala', 'America/New_York', 'America/Bogota', 'America/Caracas', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'Atlantic/South_Georgia', 'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Europe/Athens', 'Africa/Cairo', 'Europe/Moscow', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Baku', 'Asia/Karachi', 'Asia/Tashkent', 'Asia/Calcutta', 'Asia/Dhaka', 'Asia/Almaty', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Guam', 'Pacific/Noumea', 'Pacific/Auckland', 'Pacific/Fiji');
  CREATE TYPE "public"."enum_locations_address_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_locations_waiver_rule" AS ENUM('ask', 'none');
  CREATE TYPE "public"."enum_legal_entities_mailing_address_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_legal_entities_tax_status" AS ENUM('us-501c3', 'other');
  CREATE TYPE "public"."enum_activities_repeats_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum_activities_times_from" AS ENUM('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum_activities_times_until" AS ENUM('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
  CREATE TYPE "public"."enum_activities_attendance" AS ENUM('in-person', 'online', 'both');
  CREATE TYPE "public"."enum_activities_repeats_every" AS ENUM('week', 'month');
  CREATE TYPE "public"."enum_activities_repeats_week" AS ENUM('first', 'second', 'third', 'fourth', 'last');
  CREATE TYPE "public"."enum_activities_repeats_day" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum_donations_receipted_by" AS ENUM('organization', 'giving-platform', 'donor-advised-fund');
  CREATE TYPE "public"."enum_donations_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_donations_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_donations_status" AS ENUM('completed', 'refunded', 'disputed', 'failed');
  CREATE TYPE "public"."enum__donations_v_version_receipted_by" AS ENUM('organization', 'giving-platform', 'donor-advised-fund');
  CREATE TYPE "public"."enum__donations_v_version_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum__donations_v_version_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum__donations_v_version_status" AS ENUM('completed', 'refunded', 'disputed', 'failed');
  CREATE TYPE "public"."enum_recurring_donations_processor" AS ENUM('stripe');
  CREATE TYPE "public"."enum_recurring_donations_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_recurring_donations_interval" AS ENUM('month', 'year');
  CREATE TYPE "public"."enum_recurring_donations_status" AS ENUM('active', 'trialing', 'past_due', 'unpaid', 'canceled', 'incomplete', 'incomplete_expired', 'paused');
  CREATE TYPE "public"."enum_events_sessions_starttime_tz" AS ENUM('Pacific/Midway', 'Pacific/Niue', 'Pacific/Honolulu', 'Pacific/Rarotonga', 'America/Anchorage', 'Pacific/Gambier', 'America/Los_Angeles', 'America/Tijuana', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Guatemala', 'America/New_York', 'America/Bogota', 'America/Caracas', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'Atlantic/South_Georgia', 'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Europe/Athens', 'Africa/Cairo', 'Europe/Moscow', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Baku', 'Asia/Karachi', 'Asia/Tashkent', 'Asia/Calcutta', 'Asia/Dhaka', 'Asia/Almaty', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Guam', 'Pacific/Noumea', 'Pacific/Auckland', 'Pacific/Fiji');
  CREATE TYPE "public"."enum_events_sessions_endtime_tz" AS ENUM('Pacific/Midway', 'Pacific/Niue', 'Pacific/Honolulu', 'Pacific/Rarotonga', 'America/Anchorage', 'Pacific/Gambier', 'America/Los_Angeles', 'America/Tijuana', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Guatemala', 'America/New_York', 'America/Bogota', 'America/Caracas', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'Atlantic/South_Georgia', 'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Europe/Athens', 'Africa/Cairo', 'Europe/Moscow', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Baku', 'Asia/Karachi', 'Asia/Tashkent', 'Asia/Calcutta', 'Asia/Dhaka', 'Asia/Almaty', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Guam', 'Pacific/Noumea', 'Pacific/Auckland', 'Pacific/Fiji');
  CREATE TYPE "public"."enum_events_attendance" AS ENUM('whole-event', 'any-sessions');
  CREATE TYPE "public"."enum_events_waiver_rule" AS ENUM('ask', 'none');
  CREATE TYPE "public"."enum_events_lodging_offer" AS ENUM('none', 'optional', 'required');
  CREATE TYPE "public"."enum_events_lodging_nights" AS ENUM('fixed', 'extendable');
  CREATE TYPE "public"."enum_events_lodging_pricing_mode" AS ENUM('inherit', 'free', 'fixed', 'sliding');
  CREATE TYPE "public"."enum_events_lodging_pricing_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_events_lodging_pricing_unit" AS ENUM('per-person', 'per-party', 'per-person-per-night', 'per-party-per-night');
  CREATE TYPE "public"."enum_events_lodging_pricing_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum_events_pricing_mode" AS ENUM('free', 'fixed', 'sliding', 'donation');
  CREATE TYPE "public"."enum_events_pricing_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_events_pricing_unit" AS ENUM('per-person', 'per-party', 'per-person-per-session', 'per-party-per-session');
  CREATE TYPE "public"."enum_events_pricing_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum_events_newsletter_visibility" AS ENUM('both', 'web', 'email');
  CREATE TYPE "public"."enum_events_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__events_v_version_sessions_starttime_tz" AS ENUM('Pacific/Midway', 'Pacific/Niue', 'Pacific/Honolulu', 'Pacific/Rarotonga', 'America/Anchorage', 'Pacific/Gambier', 'America/Los_Angeles', 'America/Tijuana', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Guatemala', 'America/New_York', 'America/Bogota', 'America/Caracas', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'Atlantic/South_Georgia', 'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Europe/Athens', 'Africa/Cairo', 'Europe/Moscow', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Baku', 'Asia/Karachi', 'Asia/Tashkent', 'Asia/Calcutta', 'Asia/Dhaka', 'Asia/Almaty', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Guam', 'Pacific/Noumea', 'Pacific/Auckland', 'Pacific/Fiji');
  CREATE TYPE "public"."enum__events_v_version_sessions_endtime_tz" AS ENUM('Pacific/Midway', 'Pacific/Niue', 'Pacific/Honolulu', 'Pacific/Rarotonga', 'America/Anchorage', 'Pacific/Gambier', 'America/Los_Angeles', 'America/Tijuana', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/Guatemala', 'America/New_York', 'America/Bogota', 'America/Caracas', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'Atlantic/South_Georgia', 'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Europe/London', 'Europe/Berlin', 'Africa/Lagos', 'Europe/Athens', 'Africa/Cairo', 'Europe/Moscow', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Baku', 'Asia/Karachi', 'Asia/Tashkent', 'Asia/Calcutta', 'Asia/Dhaka', 'Asia/Almaty', 'Asia/Jakarta', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Brisbane', 'Australia/Sydney', 'Pacific/Guam', 'Pacific/Noumea', 'Pacific/Auckland', 'Pacific/Fiji');
  CREATE TYPE "public"."enum__events_v_version_attendance" AS ENUM('whole-event', 'any-sessions');
  CREATE TYPE "public"."enum__events_v_version_waiver_rule" AS ENUM('ask', 'none');
  CREATE TYPE "public"."enum__events_v_version_lodging_offer" AS ENUM('none', 'optional', 'required');
  CREATE TYPE "public"."enum__events_v_version_lodging_nights" AS ENUM('fixed', 'extendable');
  CREATE TYPE "public"."enum__events_v_version_lodging_pricing_mode" AS ENUM('inherit', 'free', 'fixed', 'sliding');
  CREATE TYPE "public"."enum__events_v_version_lodging_pricing_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum__events_v_version_lodging_pricing_unit" AS ENUM('per-person', 'per-party', 'per-person-per-night', 'per-party-per-night');
  CREATE TYPE "public"."enum__events_v_version_lodging_pricing_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum__events_v_version_pricing_mode" AS ENUM('free', 'fixed', 'sliding', 'donation');
  CREATE TYPE "public"."enum__events_v_version_pricing_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum__events_v_version_pricing_unit" AS ENUM('per-person', 'per-party', 'per-person-per-session', 'per-party-per-session');
  CREATE TYPE "public"."enum__events_v_version_pricing_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum__events_v_version_newsletter_visibility" AS ENUM('both', 'web', 'email');
  CREATE TYPE "public"."enum__events_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__events_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_registrations_party_age_group" AS ENUM('adult', 'minor');
  CREATE TYPE "public"."enum_registrations_party_gender" AS ENUM('female', 'male', 'other', 'prefer-not-to-say');
  CREATE TYPE "public"."enum_registrations_payment_entries_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_registrations_payment_entries_source" AS ENUM('staff', 'processor', 'inbox');
  CREATE TYPE "public"."enum_registrations_guest_address_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_registrations_status" AS ENUM('pending', 'confirmed', 'waitlisted', 'cancelled', 'attended');
  CREATE TYPE "public"."enum_registrations_gender" AS ENUM('female', 'male', 'other', 'prefer-not-to-say');
  CREATE TYPE "public"."enum_registrations_payment_status" AS ENUM('none', 'due', 'processing', 'reported', 'paid');
  CREATE TYPE "public"."enum_registrations_payment_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum_registrations_payment_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_registrations_payment_declared_method" AS ENUM('cash', 'check', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_registrations_payment_processor" AS ENUM('stripe');
  CREATE TYPE "public"."enum_stay_types_duration_type" AS ENUM('fixed', 'flexible', 'full-day');
  CREATE TYPE "public"."enum_stay_types_allow_guest_booking" AS ENUM('inherit', 'enabled', 'disabled');
  CREATE TYPE "public"."enum_stay_types_pricing_mode" AS ENUM('free', 'fixed', 'sliding');
  CREATE TYPE "public"."enum_stay_types_pricing_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_stay_types_pricing_unit" AS ENUM('per-person', 'per-party', 'per-person-per-night', 'per-party-per-night');
  CREATE TYPE "public"."enum_stay_types_pricing_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum_stay_types_waiver_rule" AS ENUM('ask', 'none');
  CREATE TYPE "public"."enum_stay_rooms_capacity_mode" AS ENUM('per-reservation', 'per-guest');
  CREATE TYPE "public"."enum_stay_rooms_resource_type" AS ENUM('staff', 'equipment', 'room');
  CREATE TYPE "public"."enum_schedules_recurring_slots_day" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum_schedules_exceptions_type" AS ENUM('vacation', 'sick', 'personal', 'closure', 'other');
  CREATE TYPE "public"."enum_schedules_schedule_type" AS ENUM('recurring', 'manual');
  CREATE TYPE "public"."enum_reservations_party_age_group" AS ENUM('adult', 'minor');
  CREATE TYPE "public"."enum_reservations_party_gender" AS ENUM('female', 'male', 'other', 'prefer-not-to-say');
  CREATE TYPE "public"."enum_reservations_payment_entries_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_reservations_payment_entries_source" AS ENUM('staff', 'processor', 'inbox');
  CREATE TYPE "public"."enum_reservations_guest_address_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_reservations_status" AS ENUM('pending', 'confirmed', 'completed', 'cancelled', 'no-show');
  CREATE TYPE "public"."enum_reservations_gender" AS ENUM('female', 'male', 'other', 'prefer-not-to-say');
  CREATE TYPE "public"."enum_reservations_purpose" AS ENUM('personal-retreat', 'family-visit', 'volunteer-work', 'event-attendance', 'other');
  CREATE TYPE "public"."enum_reservations_payment_status" AS ENUM('none', 'due', 'processing', 'reported', 'paid');
  CREATE TYPE "public"."enum_reservations_payment_settlement" AS ENUM('now', 'on-arrival');
  CREATE TYPE "public"."enum_reservations_payment_currency" AS ENUM('aed', 'afn', 'all', 'amd', 'ang', 'aoa', 'ars', 'aud', 'awg', 'azn', 'bam', 'bbd', 'bdt', 'bgn', 'bhd', 'bif', 'bmd', 'bnd', 'bob', 'brl', 'bsd', 'btn', 'bwp', 'byn', 'bzd', 'cad', 'cdf', 'chf', 'clp', 'cny', 'cop', 'crc', 'cuc', 'cup', 'cve', 'czk', 'djf', 'dkk', 'dop', 'dzd', 'egp', 'ern', 'etb', 'eur', 'fjd', 'fkp', 'gbp', 'gel', 'ghs', 'gip', 'gmd', 'gnf', 'gtq', 'gyd', 'hkd', 'hnl', 'hrk', 'htg', 'huf', 'idr', 'ils', 'inr', 'iqd', 'irr', 'isk', 'jmd', 'jod', 'jpy', 'kes', 'kgs', 'khr', 'kmf', 'kpw', 'krw', 'kwd', 'kyd', 'kzt', 'lak', 'lbp', 'lkr', 'lrd', 'lsl', 'lyd', 'mad', 'mdl', 'mga', 'mkd', 'mmk', 'mnt', 'mop', 'mru', 'mur', 'mvr', 'mwk', 'mxn', 'myr', 'mzn', 'nad', 'ngn', 'nio', 'nok', 'npr', 'nzd', 'omr', 'pab', 'pen', 'pgk', 'php', 'pkr', 'pln', 'pyg', 'qar', 'ron', 'rsd', 'rub', 'rwf', 'sar', 'sbd', 'scr', 'sdg', 'sek', 'sgd', 'shp', 'sle', 'sll', 'sos', 'srd', 'ssp', 'stn', 'svc', 'syp', 'szl', 'thb', 'tjs', 'tmt', 'tnd', 'top', 'try', 'ttd', 'twd', 'tzs', 'uah', 'ugx', 'usd', 'uyu', 'uzs', 'ves', 'vnd', 'vuv', 'wst', 'xaf', 'xcd', 'xcg', 'xdr', 'xof', 'xpf', 'xsu', 'yer', 'zar', 'zmw', 'zwg', 'zwl');
  CREATE TYPE "public"."enum_reservations_payment_declared_method" AS ENUM('cash', 'check', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_reservations_payment_processor" AS ENUM('stripe');
  CREATE TYPE "public"."enum_coupons_kind" AS ENUM('percent', 'fixed');
  CREATE TYPE "public"."enum_variants_identifiers_type" AS ENUM('isbn', 'upc', 'ean', 'asin', 'gtin', 'mpn', 'other');
  CREATE TYPE "public"."enum_variants_scan_code_format" AS ENUM('qr', 'code128', 'ean13', 'upc-a');
  CREATE TYPE "public"."enum_variants_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__variants_v_version_identifiers_type" AS ENUM('isbn', 'upc', 'ean', 'asin', 'gtin', 'mpn', 'other');
  CREATE TYPE "public"."enum__variants_v_version_scan_code_format" AS ENUM('qr', 'code128', 'ean13', 'upc-a');
  CREATE TYPE "public"."enum__variants_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__variants_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_products_identifiers_type" AS ENUM('isbn', 'upc', 'ean', 'asin', 'gtin', 'mpn', 'other');
  CREATE TYPE "public"."enum_products_scan_code_format" AS ENUM('qr', 'code128', 'ean13', 'upc-a');
  CREATE TYPE "public"."enum_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_version_identifiers_type" AS ENUM('isbn', 'upc', 'ean', 'asin', 'gtin', 'mpn', 'other');
  CREATE TYPE "public"."enum__products_v_version_scan_code_format" AS ENUM('qr', 'code128', 'ean13', 'upc-a');
  CREATE TYPE "public"."enum__products_v_published_locale" AS ENUM('en', 'es');
  CREATE TYPE "public"."enum__products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_carts_currency" AS ENUM('USD');
  CREATE TYPE "public"."enum_orders_lines_discounts_kind" AS ENUM('volume', 'coupon');
  CREATE TYPE "public"."enum_orders_payment_entries_method" AS ENUM('cash', 'check', 'card', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_orders_payment_entries_source" AS ENUM('staff', 'processor', 'inbox');
  CREATE TYPE "public"."enum_orders_status" AS ENUM('processing', 'completed', 'cancelled', 'refunded');
  CREATE TYPE "public"."enum_orders_currency" AS ENUM('USD');
  CREATE TYPE "public"."enum_orders_payment_status" AS ENUM('due', 'authorized', 'paid', 'partiallyRefunded', 'failed', 'released', 'refunded');
  CREATE TYPE "public"."enum_orders_fulfillment_method" AS ENUM('ship', 'pickup');
  CREATE TYPE "public"."enum_orders_fulfillment_status" AS ENUM('pending', 'ready', 'shipped', 'collected');
  CREATE TYPE "public"."enum_transactions_lines_discounts_kind" AS ENUM('volume', 'coupon');
  CREATE TYPE "public"."enum_transactions_payment_method" AS ENUM('stripe', 'pickup');
  CREATE TYPE "public"."enum_transactions_status" AS ENUM('pending', 'processing', 'succeeded', 'failed', 'cancelled', 'expired', 'refunded');
  CREATE TYPE "public"."enum_transactions_currency" AS ENUM('USD');
  CREATE TYPE "public"."enum_transactions_fulfillment_method" AS ENUM('ship', 'pickup');
  CREATE TYPE "public"."enum_issues_kind" AS ENUM('publish', 'resend', 'digest', 'reminder');
  CREATE TYPE "public"."enum_issues_status" AS ENUM('scheduled', 'sending', 'sent', 'failed');
  CREATE TYPE "public"."enum_subscribers_subscriptions_status" AS ENUM('pending', 'subscribed', 'unsubscribed');
  CREATE TYPE "public"."enum_suppressions_reason" AS ENUM('unsubscribed', 'bounced', 'complained', 'erased', 'manual');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'messagingDeliverEmail', 'messagingDeleteFailedMail', 'profileEraseClosedAccounts', 'profileDeleteExpired', 'profileClaimRecords', 'profileClaimNewRecords', 'paymentSettlePaidReport', 'contentRefreshLegalDocuments', 'contentDeleteExpiredSubmissions', 'publicationGenerateEpub', 'reservationCancelWithEvent', 'reservationClearGuestContact', 'reservationSyncEventTimezones', 'reservationExpireCheckout', 'reservationBookLinkedStay', 'reservationRemindRegistration', 'reservationRemindPayment', 'reservationCancelLapsedStay', 'storeCaptureHold', 'storeRemindStaff', 'storeCancelLapsedOrder', 'storeDeleteAbandonedCheckouts', 'subscriptionSendIssue', 'subscriptionCollectDigests', 'subscriptionScheduleIssue', 'subscriptionDeleteUnconfirmed', 'contentSyncIndexedNames', 'translateContent', 'remindEventSubscribers', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_log_parent_task_slug" AS ENUM('inline', 'messagingDeliverEmail', 'messagingDeleteFailedMail', 'profileEraseClosedAccounts', 'profileDeleteExpired', 'profileClaimRecords', 'profileClaimNewRecords', 'paymentSettlePaidReport', 'contentRefreshLegalDocuments', 'contentDeleteExpiredSubmissions', 'publicationGenerateEpub', 'reservationCancelWithEvent', 'reservationClearGuestContact', 'reservationSyncEventTimezones', 'reservationExpireCheckout', 'reservationBookLinkedStay', 'reservationRemindRegistration', 'reservationRemindPayment', 'reservationCancelLapsedStay', 'storeCaptureHold', 'storeRemindStaff', 'storeCancelLapsedOrder', 'storeDeleteAbandonedCheckouts', 'subscriptionSendIssue', 'subscriptionCollectDigests', 'subscriptionScheduleIssue', 'subscriptionDeleteUnconfirmed', 'contentSyncIndexedNames', 'translateContent', 'remindEventSubscribers', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'messagingDeliverEmail', 'messagingDeleteFailedMail', 'profileEraseClosedAccounts', 'profileDeleteExpired', 'profileClaimRecords', 'profileClaimNewRecords', 'paymentSettlePaidReport', 'contentRefreshLegalDocuments', 'contentDeleteExpiredSubmissions', 'publicationGenerateEpub', 'reservationCancelWithEvent', 'reservationClearGuestContact', 'reservationSyncEventTimezones', 'reservationExpireCheckout', 'reservationBookLinkedStay', 'reservationRemindRegistration', 'reservationRemindPayment', 'reservationCancelLapsedStay', 'storeCaptureHold', 'storeRemindStaff', 'storeCancelLapsedOrder', 'storeDeleteAbandonedCheckouts', 'subscriptionSendIssue', 'subscriptionCollectDigests', 'subscriptionScheduleIssue', 'subscriptionDeleteUnconfirmed', 'contentSyncIndexedNames', 'translateContent', 'remindEventSubscribers', 'schedulePublish');
  CREATE TYPE "public"."enum_payment_instructions_methods_offered_for" AS ENUM('donations', 'bookings', 'orders');
  CREATE TYPE "public"."enum_payment_instructions_methods_method" AS ENUM('cash', 'check', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum_payment_instructions_methods_bank_details" AS ENUM('on-request', 'published');
  CREATE TYPE "public"."enum_payment_instructions_giving_ways_kind" AS ENUM('employer-matching', 'giving-platform', 'securities', 'bequest');
  CREATE TYPE "public"."enum__payment_instructions_v_version_methods_offered_for" AS ENUM('donations', 'bookings', 'orders');
  CREATE TYPE "public"."enum__payment_instructions_v_version_methods_method" AS ENUM('cash', 'check', 'bank-transfer', 'zelle', 'paypal', 'other');
  CREATE TYPE "public"."enum__payment_instructions_v_version_methods_bank_details" AS ENUM('on-request', 'published');
  CREATE TYPE "public"."enum__payment_instructions_v_version_giving_ways_kind" AS ENUM('employer-matching', 'giving-platform', 'securities', 'bequest');
  CREATE TYPE "public"."enum_header_nav_items_panel_groups_items_icon" AS ENUM('Accessibility', 'Award', 'Baby', 'Bed', 'Bell', 'Book', 'BookOpen', 'Bookmark', 'Building2', 'Bus', 'Calendar', 'CalendarDays', 'Camera', 'Car', 'ClipboardList', 'Clock', 'Compass', 'FileText', 'Download', 'Feather', 'Flag', 'Flame', 'Flower2', 'Gift', 'Globe', 'GraduationCap', 'HandCoins', 'Handshake', 'Headphones', 'Heart', 'HeartHandshake', 'CircleHelp', 'House', 'Image', 'Info', 'Languages', 'Leaf', 'Library', 'Lightbulb', 'MapPin', 'Mail', 'MessageCircle', 'Mic', 'Music', 'Newspaper', 'Phone', 'PiggyBank', 'Play', 'Presentation', 'Quote', 'Receipt', 'Route', 'Scroll', 'Search', 'Shield', 'ShoppingBag', 'Soup', 'Sparkles', 'Sprout', 'Star', 'Store', 'Sun', 'Sunrise', 'Target', 'Tent', 'Ticket', 'TreePine', 'Users', 'Utensils', 'Video', 'Wallet');
  CREATE TYPE "public"."enum_header_nav_items_panel_groups_items_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_header_blocks_nav_promo_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_header_blocks_listing_filters_posts_kind" AS ENUM('article', 'announcement', 'report');
  CREATE TYPE "public"."enum_header_blocks_listing_filters_places_kind" AS ENUM('building', 'campus', 'town', 'city');
  CREATE TYPE "public"."enum_header_blocks_listing_filters_facilities_kind" AS ENUM('hall', 'building', 'room', 'shop');
  CREATE TYPE "public"."enum_header_blocks_listing_source" AS ENUM('collection', 'selection', 'children');
  CREATE TYPE "public"."enum_header_blocks_listing_sort" AS ENUM('default', 'newest', 'oldest', 'title');
  CREATE TYPE "public"."enum_header_nav_items_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_header_nav_items_panel_cta_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_header_ctas_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_header_ctas_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_header_notifications_tone" AS ENUM('info', 'urgent');
  CREATE TYPE "public"."enum_footer_content_columns_size" AS ENUM('oneQuarter', 'oneThird', 'half', 'twoThirds', 'threeQuarters', 'full');
  CREATE TYPE "public"."enum_footer_navigation_groups_navigation_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_footer_utility_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_footer_social_links_link_network" AS ENUM('bluesky', 'facebook', 'github', 'instagram', 'linkedin', 'pinterest', 'twitch', 'twitter', 'vimeo', 'youtube');
  CREATE TYPE "public"."enum_store_settings_shipping_rates_countries" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_store_settings_tax_rates_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TABLE "media" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"luminance" jsonb,
  	"blur_data_u_r_l" varchar,
  	"folder_id" uuid,
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"_stored" boolean,
  	"_transforms" jsonb,
  	"original_filename" varchar,
  	"original_url" varchar,
  	"original_mime_type" varchar,
  	"original_filesize" numeric,
  	"original_width" numeric,
  	"original_height" numeric,
  	"original_prefix" varchar,
  	"original__objectkey" varchar,
  	"original__stored" boolean,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"variants_thumbnail_url" varchar,
  	"variants_thumbnail_width" numeric,
  	"variants_thumbnail_height" numeric,
  	"variants_thumbnail_mime_type" varchar,
  	"variants_thumbnail_filesize" numeric,
  	"variants_thumbnail_filename" varchar,
  	"variants_thumbnail_prefix" varchar,
  	"variants_thumbnail__objectkey" varchar,
  	"variants_thumbnail__stored" boolean,
  	"variants_square_url" varchar,
  	"variants_square_width" numeric,
  	"variants_square_height" numeric,
  	"variants_square_mime_type" varchar,
  	"variants_square_filesize" numeric,
  	"variants_square_filename" varchar,
  	"variants_square_prefix" varchar,
  	"variants_square__objectkey" varchar,
  	"variants_square__stored" boolean,
  	"variants_small_url" varchar,
  	"variants_small_width" numeric,
  	"variants_small_height" numeric,
  	"variants_small_mime_type" varchar,
  	"variants_small_filesize" numeric,
  	"variants_small_filename" varchar,
  	"variants_small_prefix" varchar,
  	"variants_small__objectkey" varchar,
  	"variants_small__stored" boolean,
  	"variants_medium_url" varchar,
  	"variants_medium_width" numeric,
  	"variants_medium_height" numeric,
  	"variants_medium_mime_type" varchar,
  	"variants_medium_filesize" numeric,
  	"variants_medium_filename" varchar,
  	"variants_medium_prefix" varchar,
  	"variants_medium__objectkey" varchar,
  	"variants_medium__stored" boolean,
  	"variants_large_url" varchar,
  	"variants_large_width" numeric,
  	"variants_large_height" numeric,
  	"variants_large_mime_type" varchar,
  	"variants_large_filesize" numeric,
  	"variants_large_filename" varchar,
  	"variants_large_prefix" varchar,
  	"variants_large__objectkey" varchar,
  	"variants_large__stored" boolean,
  	"variants_xlarge_url" varchar,
  	"variants_xlarge_width" numeric,
  	"variants_xlarge_height" numeric,
  	"variants_xlarge_mime_type" varchar,
  	"variants_xlarge_filesize" numeric,
  	"variants_xlarge_filename" varchar,
  	"variants_xlarge_prefix" varchar,
  	"variants_xlarge__objectkey" varchar,
  	"variants_xlarge__stored" boolean,
  	"variants_og_url" varchar,
  	"variants_og_width" numeric,
  	"variants_og_height" numeric,
  	"variants_og_mime_type" varchar,
  	"variants_og_filesize" numeric,
  	"variants_og_filename" varchar,
  	"variants_og_prefix" varchar,
  	"variants_og__objectkey" varchar,
  	"variants_og__stored" boolean
  );
  
  CREATE TABLE "media_locales" (
  	"caption" jsonb,
  	"alt" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "media_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar,
  	"locale" "_locales"
  );
  
  CREATE TABLE "media_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "media_folders" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"folder_id" uuid,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media_folders_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "users_grants" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"role" varchar NOT NULL,
  	"until" timestamp(3) with time zone,
  	"note" varchar,
  	"granted_by_id" uuid,
  	"granted_at" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users_relationships" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum_users_relationships_type" NOT NULL,
  	"related_user_id" uuid NOT NULL,
  	"note" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users_relationship_invitations" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum_users_relationship_invitations_type" NOT NULL,
  	"email" varchar,
  	"token_hash" varchar,
  	"invited_at" timestamp(3) with time zone NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"address" varchar NOT NULL,
  	"is_primary" boolean DEFAULT false,
  	"provider" "enum_users_emails_provider",
  	"linked_account_id" varchar,
  	"revert_token_hash" varchar,
  	"revert_token_expires_at" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users_addresses" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"street_address" varchar,
  	"extended_address" varchar,
  	"dependent_locality" varchar,
  	"city" varchar,
  	"state" varchar,
  	"postal_code" varchar,
  	"country" "enum_users_addresses_country",
  	"is_primary" boolean DEFAULT false,
  	"apple_maps_auid" varchar,
  	"google_maps_place_id" varchar,
  	"open_street_map_id" varchar,
  	"latitude" numeric,
  	"longitude" numeric,
  	"address_validation_status" varchar,
  	"address_validation_checked_at" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users_phones" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"number" varchar NOT NULL,
  	"country" varchar,
  	"ext" varchar,
  	"national_number" varchar,
  	"is_primary" boolean DEFAULT false,
  	"verified" boolean DEFAULT false,
  	"verified_at" timestamp(3) with time zone,
  	"verification_requested_at" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "users" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"public_id" varchar,
  	"name" varchar,
  	"preferred_locale" "enum_users_preferred_locale",
  	"timezone" "enum_users_timezone",
  	"device_timezone" varchar,
  	"locale_reset_from" "enum_users_locale_reset_from",
  	"two_factor_otp_channel" "enum_users_two_factor_otp_channel" DEFAULT 'email',
  	"theme" "enum_users_theme",
  	"email" varchar NOT NULL,
  	"email_verified" boolean DEFAULT false,
  	"two_factor_enabled" boolean DEFAULT false,
  	"two_factor_reset_at" timestamp(3) with time zone,
  	"two_factor_reset_token_hash" varchar,
  	"phone_number" varchar,
  	"phone_number_verified" boolean DEFAULT false,
  	"image" varchar,
  	"given_name" varchar,
  	"family_name" varchar,
  	"honorific_prefix" "enum_users_honorific_prefix",
  	"additional_name" varchar,
  	"honorific_suffix" "enum_users_honorific_suffix",
  	"pronouns" "enum_users_pronouns",
  	"gender" "enum_users_gender",
  	"terms_accepted_version" varchar,
  	"terms_accepted_at" timestamp(3) with time zone,
  	"terms_accepted_version_id" varchar,
  	"terms_accepted_locale" varchar,
  	"terms_accepted_minimum_age" numeric,
  	"birthdate" varchar,
  	"minor_restricted_at" timestamp(3) with time zone,
  	"memorialized_at" timestamp(3) with time zone,
  	"death_date" timestamp(3) with time zone,
  	"erased_at" timestamp(3) with time zone,
  	"deletion_requested_at" timestamp(3) with time zone,
  	"deletion_token_hash" varchar,
  	"deletion_token_expires_at" timestamp(3) with time zone,
  	"step_up_attempts" numeric DEFAULT 0,
  	"step_up_lock_until" timestamp(3) with time zone,
  	"stripe_customer_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "users_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"locations_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "pending_email_links" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"address" varchar NOT NULL,
  	"owner_id" uuid NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"token_expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "user_documents" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"owner_id" uuid NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"category" "enum_user_documents_category" DEFAULT 'general',
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"_stored" boolean,
  	"_transforms" jsonb,
  	"original_filename" varchar,
  	"original_url" varchar,
  	"original_mime_type" varchar,
  	"original_filesize" numeric,
  	"original_width" numeric,
  	"original_height" numeric,
  	"original_prefix" varchar,
  	"original__objectkey" varchar,
  	"original__stored" boolean,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "user_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "user_journal" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"user_id" uuid NOT NULL,
  	"event" "enum_user_journal_event" NOT NULL,
  	"detail" varchar,
  	"detail_erased" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "user_journal_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "user_merge_requests" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"survivor_id" uuid,
  	"loser_id" uuid,
  	"survivor_email_snapshot" varchar NOT NULL,
  	"loser_email_snapshot" varchar NOT NULL,
  	"status" "enum_user_merge_requests_status" DEFAULT 'pending' NOT NULL,
  	"member_started" boolean DEFAULT false,
  	"note" varchar,
  	"survivor_token_hash" varchar,
  	"survivor_token_expires_at" timestamp(3) with time zone,
  	"survivor_confirmed_at" timestamp(3) with time zone,
  	"loser_token_hash" varchar,
  	"loser_token_expires_at" timestamp(3) with time zone,
  	"loser_confirmed_at" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"cancelled_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "user_merge_requests_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "user_notes" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"user_id" uuid NOT NULL,
  	"body" varchar NOT NULL,
  	"visible_to_subject" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "user_notes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "sessions" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"token" varchar NOT NULL,
  	"ip_address" varchar,
  	"user_agent" varchar,
  	"user_id" uuid NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "accounts" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"account_id" varchar NOT NULL,
  	"provider_id" varchar NOT NULL,
  	"user_id" uuid NOT NULL,
  	"access_token" varchar,
  	"refresh_token" varchar,
  	"id_token" varchar,
  	"access_token_expires_at" timestamp(3) with time zone,
  	"refresh_token_expires_at" timestamp(3) with time zone,
  	"scope" varchar,
  	"password" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "verifications" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"identifier" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "passkeys" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"public_key" varchar NOT NULL,
  	"user_id" uuid NOT NULL,
  	"credential_i_d" varchar NOT NULL,
  	"counter" numeric NOT NULL,
  	"device_type" varchar NOT NULL,
  	"backed_up" boolean DEFAULT false NOT NULL,
  	"transports" varchar,
  	"aaguid" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "two_factors" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"secret" varchar NOT NULL,
  	"backup_codes" varchar NOT NULL,
  	"user_id" uuid NOT NULL,
  	"verified" boolean DEFAULT true,
  	"failed_verification_count" numeric DEFAULT 0,
  	"locked_until" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "rate_limits" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"count" numeric NOT NULL,
  	"last_request" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "incoming_payments_reverses" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"amount" numeric,
  	"collection" varchar,
  	"doc" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "incoming_payments_allocations" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"target" varchar NOT NULL,
  	"kind" "enum_incoming_payments_allocations_kind" NOT NULL,
  	"amount" numeric NOT NULL,
  	"collection" varchar NOT NULL,
  	"doc" varchar NOT NULL,
  	"entry" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "incoming_payments" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" "enum_incoming_payments_kind" DEFAULT 'payment' NOT NULL,
  	"status" "enum_incoming_payments_status" DEFAULT 'unmatched' NOT NULL,
  	"amount" numeric NOT NULL,
  	"fee" numeric,
  	"currency" "enum_incoming_payments_currency" DEFAULT 'usd' NOT NULL,
  	"method" "enum_incoming_payments_method" NOT NULL,
  	"received_at" timestamp(3) with time zone NOT NULL,
  	"payer_label" varchar,
  	"payer_name" varchar,
  	"payer_email" varchar,
  	"payer_identity" varchar,
  	"reference" varchar,
  	"reference_key" varchar,
  	"memo" varchar,
  	"allocated_by_id" uuid,
  	"allocated_at" timestamp(3) with time zone,
  	"allocated_rule" "enum_incoming_payments_allocated_rule",
  	"ignored_reason" varchar,
  	"source" varchar NOT NULL,
  	"source_key" varchar NOT NULL,
  	"raw" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "incoming_payments_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "payer_pairings" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"identity" varchar NOT NULL,
  	"label" varchar NOT NULL,
  	"method" "enum_payer_pairings_method",
  	"member_id" uuid,
  	"intermediary" boolean DEFAULT false,
  	"note" varchar,
  	"confirmed_by_id" uuid,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payer_pairings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "payment_reports" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"status" "enum_payment_reports_status" DEFAULT 'open' NOT NULL,
  	"title" varchar,
  	"target" varchar NOT NULL,
  	"doc" varchar,
  	"label" varchar,
  	"member_id" uuid NOT NULL,
  	"method" "enum_payment_reports_method" NOT NULL,
  	"amount" numeric NOT NULL,
  	"currency" "enum_payment_reports_currency" DEFAULT 'usd' NOT NULL,
  	"reference" varchar,
  	"payer_name" varchar,
  	"rest_is_gift" boolean DEFAULT false,
  	"reference_key" varchar,
  	"claim_key" varchar,
  	"check_number" varchar,
  	"check_routing" varchar,
  	"check_account_last4" varchar,
  	"check_written_on" timestamp(3) with time zone,
  	"check_bank" varchar,
  	"details" jsonb,
  	"incoming_payment_id" uuid,
  	"entry" varchar,
  	"closed_reason" varchar,
  	"reported_at" timestamp(3) with time zone,
  	"not_found_at" timestamp(3) with time zone,
  	"resolved_at" timestamp(3) with time zone,
  	"resolved_by_id" uuid,
  	"resolved_rule" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payment_reports_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "pages_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum_pages_hero_links_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "pages_hero_links_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_cta_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_blocks_cta_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum_pages_blocks_cta_links_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "pages_blocks_cta_links_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_cta_locales" (
  	"rich_text" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_content_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"size" "enum_pages_blocks_content_columns_size" DEFAULT 'oneThird',
  	"enable_link" boolean,
  	"link_type" "enum_pages_blocks_content_columns_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum_pages_blocks_content_columns_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "pages_blocks_content_columns_locales" (
  	"rich_text" jsonb,
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"quote_id" uuid,
  	"source_id" uuid,
  	"cite" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_quote_locales" (
  	"text" varchar,
  	"attribution" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_person_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"biography_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_gallery_pictures" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "pages_blocks_gallery_pictures_locales" (
  	"caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"columns" "enum_pages_blocks_gallery_columns" DEFAULT '3',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"poster_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_video_embed_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_documents_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"file_id" uuid,
  	"date" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "pages_blocks_documents_items_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_documents_locales" (
  	"heading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_form_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"form_id" uuid,
  	"enable_intro" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_form_block_locales" (
  	"intro_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_listing_filters_posts_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_pages_blocks_listing_filters_posts_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_listing_filters_places_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_pages_blocks_listing_filters_places_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_listing_filters_facilities_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_pages_blocks_listing_filters_facilities_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_listing" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"source" "enum_pages_blocks_listing_source" DEFAULT 'collection',
  	"collection" varchar,
  	"sort" "enum_pages_blocks_listing_sort" DEFAULT 'default',
  	"filters_pages_parent_id" uuid,
  	"filters_posts_event_id" uuid,
  	"filters_places_parent_id" uuid,
  	"filters_facilities_parent_id" uuid,
  	"filters_timeline_entries_place_id" uuid,
  	"filters_albums_event_id" uuid,
  	"filters_album_photos_album_id" uuid,
  	"window_from" timestamp(3) with time zone,
  	"window_until" timestamp(3) with time zone,
  	"window_this_month" boolean,
  	"view" varchar DEFAULT 'cards',
  	"variant" varchar,
  	"limit" numeric DEFAULT 6,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_listing_locales" (
  	"intro_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_blocks_location_header" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"parent_id" uuid,
  	"hero_type" "enum_pages_hero_type" DEFAULT 'lowImpact',
  	"hero_media_id" uuid,
  	"hero_poster_image_id" uuid,
  	"published_at" timestamp(3) with time zone,
  	"slug" varchar,
  	"path" varchar,
  	"location_id" uuid,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pages_locales" (
  	"title" varchar,
  	"hero_rich_text" jsonb,
  	"meta_title" varchar,
  	"meta_image_id" uuid,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_pages_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"events_id" uuid,
  	"locations_id" uuid,
  	"tags_id" uuid,
  	"biographies_id" uuid,
  	"places_id" uuid,
  	"facilities_id" uuid,
  	"timeline_entries_id" uuid,
  	"quotes_id" uuid,
  	"album_photos_id" uuid,
  	"activities_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "_pages_v_version_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_version_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum__pages_v_version_hero_links_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_version_hero_links_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_cta_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_blocks_cta_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum__pages_v_blocks_cta_links_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cta_links_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_cta" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cta_locales" (
  	"rich_text" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_content_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"size" "enum__pages_v_blocks_content_columns_size" DEFAULT 'oneThird',
  	"enable_link" boolean,
  	"link_type" "enum__pages_v_blocks_content_columns_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_appearance" "enum__pages_v_blocks_content_columns_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_content_columns_locales" (
  	"rich_text" jsonb,
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_media_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"quote_id" uuid,
  	"source_id" uuid,
  	"cite" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_quote_locales" (
  	"text" varchar,
  	"attribution" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_person_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"biography_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_gallery_pictures" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_gallery_pictures_locales" (
  	"caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"columns" "enum__pages_v_blocks_gallery_columns" DEFAULT '3',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_video_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"poster_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_video_embed_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_documents_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"file_id" uuid,
  	"date" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_documents_items_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_documents_locales" (
  	"heading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_form_block" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"form_id" uuid,
  	"enable_intro" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_form_block_locales" (
  	"intro_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_listing_filters_posts_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum__pages_v_blocks_listing_filters_posts_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_listing_filters_places_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum__pages_v_blocks_listing_filters_places_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_listing_filters_facilities_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum__pages_v_blocks_listing_filters_facilities_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_listing" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"source" "enum__pages_v_blocks_listing_source" DEFAULT 'collection',
  	"collection" varchar,
  	"sort" "enum__pages_v_blocks_listing_sort" DEFAULT 'default',
  	"filters_pages_parent_id" uuid,
  	"filters_posts_event_id" uuid,
  	"filters_places_parent_id" uuid,
  	"filters_facilities_parent_id" uuid,
  	"filters_timeline_entries_place_id" uuid,
  	"filters_albums_event_id" uuid,
  	"filters_album_photos_album_id" uuid,
  	"window_from" timestamp(3) with time zone,
  	"window_until" timestamp(3) with time zone,
  	"window_this_month" boolean,
  	"view" varchar DEFAULT 'cards',
  	"variant" varchar,
  	"limit" numeric DEFAULT 6,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_listing_locales" (
  	"intro_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_location_header" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version__order" varchar,
  	"version_parent_id" uuid,
  	"version_hero_type" "enum__pages_v_version_hero_type" DEFAULT 'lowImpact',
  	"version_hero_media_id" uuid,
  	"version_hero_poster_image_id" uuid,
  	"version_published_at" timestamp(3) with time zone,
  	"version_slug" varchar,
  	"version_path" varchar,
  	"version_location_id" uuid,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__pages_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_pages_v_locales" (
  	"version_title" varchar,
  	"version_hero_rich_text" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_image_id" uuid,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"events_id" uuid,
  	"locations_id" uuid,
  	"tags_id" uuid,
  	"biographies_id" uuid,
  	"places_id" uuid,
  	"facilities_id" uuid,
  	"timeline_entries_id" uuid,
  	"quotes_id" uuid,
  	"album_photos_id" uuid,
  	"activities_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "posts_printed_byline" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "posts_printed_byline_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "posts" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" varchar DEFAULT 'article',
  	"hero_image_id" uuid,
  	"published_at" timestamp(3) with time zone,
  	"slug" varchar,
  	"path" varchar,
  	"location_id" uuid,
  	"event_id" uuid,
  	"newsletter_send_on_publish" boolean DEFAULT true,
  	"newsletter_visibility" "enum_posts_newsletter_visibility" DEFAULT 'both',
  	"newsletter_first_published_at" timestamp(3) with time zone,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_via" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "posts_locales" (
  	"title" varchar,
  	"content" jsonb,
  	"meta_title" varchar,
  	"meta_image_id" uuid,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_posts_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "posts_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" uuid,
  	"tags_id" uuid,
  	"users_id" uuid,
  	"biographies_id" uuid
  );
  
  CREATE TABLE "_posts_v_version_printed_byline" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_posts_v_version_printed_byline_locales" (
  	"name" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_posts_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_kind" varchar DEFAULT 'article',
  	"version_hero_image_id" uuid,
  	"version_published_at" timestamp(3) with time zone,
  	"version_slug" varchar,
  	"version_path" varchar,
  	"version_location_id" uuid,
  	"version_event_id" uuid,
  	"version_newsletter_send_on_publish" boolean DEFAULT true,
  	"version_newsletter_visibility" "enum__posts_v_version_newsletter_visibility" DEFAULT 'both',
  	"version_newsletter_first_published_at" timestamp(3) with time zone,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_via" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__posts_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_posts_v_locales" (
  	"version_title" varchar,
  	"version_content" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_image_id" uuid,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__posts_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_posts_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" uuid,
  	"tags_id" uuid,
  	"users_id" uuid,
  	"biographies_id" uuid
  );
  
  CREATE TABLE "tags" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"slug" varchar NOT NULL,
  	"newsletter_subscribable" boolean DEFAULT false,
  	"newsletter_frequency" "enum_tags_newsletter_frequency" DEFAULT 'immediate',
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tags_locales" (
  	"title" varchar NOT NULL,
  	"newsletter_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "tags_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "legal_documents" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum_legal_documents_type",
  	"slug" varchar,
  	"version" varchar DEFAULT '1.0',
  	"effective_date" timestamp(3) with time zone,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "legal_documents_locales" (
  	"title" varchar,
  	"body" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_legal_documents_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "legal_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_legal_documents_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_type" "enum__legal_documents_v_version_type",
  	"version_slug" varchar,
  	"version_version" varchar DEFAULT '1.0',
  	"version_effective_date" timestamp(3) with time zone,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__legal_documents_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_legal_documents_v_locales" (
  	"version_title" varchar,
  	"version_body" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__legal_documents_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_legal_documents_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "albums" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"access" varchar DEFAULT 'member',
  	"consent_by_id" uuid,
  	"consent_at" timestamp(3) with time zone,
  	"consent_wording" varchar,
  	"cover_id" uuid,
  	"date" timestamp(3) with time zone,
  	"slug" varchar,
  	"location_id" uuid,
  	"event_id" uuid,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "albums_locales" (
  	"title" varchar,
  	"description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_albums_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "albums_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "_albums_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_access" varchar DEFAULT 'member',
  	"version_consent_by_id" uuid,
  	"version_consent_at" timestamp(3) with time zone,
  	"version_consent_wording" varchar,
  	"version_cover_id" uuid,
  	"version_date" timestamp(3) with time zone,
  	"version_slug" varchar,
  	"version_location_id" uuid,
  	"version_event_id" uuid,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__albums_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_albums_v_locales" (
  	"version_title" varchar,
  	"version_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__albums_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_albums_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "album_photos" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_album_photos_photos_order" varchar,
  	"album_id" uuid NOT NULL,
  	"people" "enum_album_photos_people",
  	"review_status" "enum_album_photos_review_status" DEFAULT 'pending' NOT NULL,
  	"review_note" varchar,
  	"review_by_id" uuid,
  	"review_at" timestamp(3) with time zone,
  	"review_consent_wording" varchar,
  	"access" varchar DEFAULT 'member' NOT NULL,
  	"album_access" varchar,
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"_stored" boolean,
  	"_transforms" jsonb,
  	"original_filename" varchar,
  	"original_url" varchar,
  	"original_mime_type" varchar,
  	"original_filesize" numeric,
  	"original_width" numeric,
  	"original_height" numeric,
  	"original_prefix" varchar,
  	"original__objectkey" varchar,
  	"original__stored" boolean,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"variants_thumbnail_url" varchar,
  	"variants_thumbnail_width" numeric,
  	"variants_thumbnail_height" numeric,
  	"variants_thumbnail_mime_type" varchar,
  	"variants_thumbnail_filesize" numeric,
  	"variants_thumbnail_filename" varchar,
  	"variants_thumbnail_prefix" varchar,
  	"variants_thumbnail__objectkey" varchar,
  	"variants_thumbnail__stored" boolean,
  	"variants_square_url" varchar,
  	"variants_square_width" numeric,
  	"variants_square_height" numeric,
  	"variants_square_mime_type" varchar,
  	"variants_square_filesize" numeric,
  	"variants_square_filename" varchar,
  	"variants_square_prefix" varchar,
  	"variants_square__objectkey" varchar,
  	"variants_square__stored" boolean,
  	"variants_small_url" varchar,
  	"variants_small_width" numeric,
  	"variants_small_height" numeric,
  	"variants_small_mime_type" varchar,
  	"variants_small_filesize" numeric,
  	"variants_small_filename" varchar,
  	"variants_small_prefix" varchar,
  	"variants_small__objectkey" varchar,
  	"variants_small__stored" boolean,
  	"variants_medium_url" varchar,
  	"variants_medium_width" numeric,
  	"variants_medium_height" numeric,
  	"variants_medium_mime_type" varchar,
  	"variants_medium_filesize" numeric,
  	"variants_medium_filename" varchar,
  	"variants_medium_prefix" varchar,
  	"variants_medium__objectkey" varchar,
  	"variants_medium__stored" boolean,
  	"variants_large_url" varchar,
  	"variants_large_width" numeric,
  	"variants_large_height" numeric,
  	"variants_large_mime_type" varchar,
  	"variants_large_filesize" numeric,
  	"variants_large_filename" varchar,
  	"variants_large_prefix" varchar,
  	"variants_large__objectkey" varchar,
  	"variants_large__stored" boolean,
  	"variants_xlarge_url" varchar,
  	"variants_xlarge_width" numeric,
  	"variants_xlarge_height" numeric,
  	"variants_xlarge_mime_type" varchar,
  	"variants_xlarge_filesize" numeric,
  	"variants_xlarge_filename" varchar,
  	"variants_xlarge_prefix" varchar,
  	"variants_xlarge__objectkey" varchar,
  	"variants_xlarge__stored" boolean
  );
  
  CREATE TABLE "album_photos_locales" (
  	"caption" varchar,
  	"alt" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "album_photos_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar,
  	"locale" "_locales"
  );
  
  CREATE TABLE "album_photos_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "biographies" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"portrait_id" uuid,
  	"name_in_script" varchar,
  	"name_language" "enum_biographies_name_language",
  	"born_date" timestamp(3) with time zone,
  	"born_precision" "enum_biographies_born_precision" DEFAULT 'day',
  	"born_circa" boolean,
  	"born_month" numeric,
  	"died_date" timestamp(3) with time zone,
  	"died_precision" "enum_biographies_died_precision" DEFAULT 'day',
  	"died_circa" boolean,
  	"died_month" numeric,
  	"link_type" "enum_biographies_link_type" DEFAULT 'none',
  	"link_page_id" uuid,
  	"link_url" varchar,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "biographies_locales" (
  	"name" varchar,
  	"role" varchar,
  	"biography" varchar,
  	"earlier_name" varchar,
  	"tenure" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_biographies_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "biographies_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_biographies_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_slug" varchar,
  	"version_portrait_id" uuid,
  	"version_name_in_script" varchar,
  	"version_name_language" "enum__biographies_v_version_name_language",
  	"version_born_date" timestamp(3) with time zone,
  	"version_born_precision" "enum__biographies_v_version_born_precision" DEFAULT 'day',
  	"version_born_circa" boolean,
  	"version_born_month" numeric,
  	"version_died_date" timestamp(3) with time zone,
  	"version_died_precision" "enum__biographies_v_version_died_precision" DEFAULT 'day',
  	"version_died_circa" boolean,
  	"version_died_month" numeric,
  	"version_link_type" "enum__biographies_v_version_link_type" DEFAULT 'none',
  	"version_link_page_id" uuid,
  	"version_link_url" varchar,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__biographies_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_biographies_v_locales" (
  	"version_name" varchar,
  	"version_role" varchar,
  	"version_biography" varchar,
  	"version_earlier_name" varchar,
  	"version_tenure" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__biographies_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_biographies_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "places" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"slug" varchar,
  	"picture_id" uuid,
  	"kind" "enum_places_kind",
  	"coordinates_latitude" numeric,
  	"coordinates_longitude" numeric,
  	"link_type" "enum_places_link_type" DEFAULT 'none',
  	"link_page_id" uuid,
  	"link_url" varchar,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "places_locales" (
  	"name" varchar,
  	"description" varchar,
  	"address" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_places_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "places_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_places_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_parent_id" uuid,
  	"version_slug" varchar,
  	"version_picture_id" uuid,
  	"version_kind" "enum__places_v_version_kind",
  	"version_coordinates_latitude" numeric,
  	"version_coordinates_longitude" numeric,
  	"version_link_type" "enum__places_v_version_link_type" DEFAULT 'none',
  	"version_link_page_id" uuid,
  	"version_link_url" varchar,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__places_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_places_v_locales" (
  	"version_name" varchar,
  	"version_description" varchar,
  	"version_address" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__places_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_places_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "facilities_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_facilities_hours_days",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "facilities_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"opens" varchar,
  	"closes" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "facilities_hours_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "facilities" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"slug" varchar,
  	"picture_id" uuid,
  	"kind" "enum_facilities_kind",
  	"coordinates_latitude" numeric,
  	"coordinates_longitude" numeric,
  	"link_type" "enum_facilities_link_type" DEFAULT 'none',
  	"link_page_id" uuid,
  	"link_url" varchar,
  	"location_id" uuid,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "facilities_locales" (
  	"name" varchar,
  	"description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_facilities_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "facilities_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_facilities_v_version_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum__facilities_v_version_hours_days",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_facilities_v_version_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"opens" varchar,
  	"closes" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_facilities_v_version_hours_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_facilities_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_parent_id" uuid,
  	"version_slug" varchar,
  	"version_picture_id" uuid,
  	"version_kind" "enum__facilities_v_version_kind",
  	"version_coordinates_latitude" numeric,
  	"version_coordinates_longitude" numeric,
  	"version_link_type" "enum__facilities_v_version_link_type" DEFAULT 'none',
  	"version_link_page_id" uuid,
  	"version_link_url" varchar,
  	"version_location_id" uuid,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__facilities_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_facilities_v_locales" (
  	"version_name" varchar,
  	"version_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__facilities_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_facilities_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "timeline_entries" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"when_date" timestamp(3) with time zone,
  	"when_precision" "enum_timeline_entries_when_precision" DEFAULT 'day',
  	"when_circa" boolean,
  	"when_end" timestamp(3) with time zone,
  	"when_month" numeric,
  	"picture_id" uuid,
  	"place_id" uuid,
  	"link_type" "enum_timeline_entries_link_type" DEFAULT 'none',
  	"link_page_id" uuid,
  	"link_url" varchar,
  	"location_id" uuid,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "timeline_entries_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_timeline_entries_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "timeline_entries_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "_timeline_entries_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_when_date" timestamp(3) with time zone,
  	"version_when_precision" "enum__timeline_entries_v_version_when_precision" DEFAULT 'day',
  	"version_when_circa" boolean,
  	"version_when_end" timestamp(3) with time zone,
  	"version_when_month" numeric,
  	"version_picture_id" uuid,
  	"version_place_id" uuid,
  	"version_link_type" "enum__timeline_entries_v_version_link_type" DEFAULT 'none',
  	"version_link_page_id" uuid,
  	"version_link_url" varchar,
  	"version_location_id" uuid,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__timeline_entries_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_timeline_entries_v_locales" (
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__timeline_entries_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_timeline_entries_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "quotes" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"original" varchar,
  	"original_language" "enum_quotes_original_language",
  	"transliteration" varchar,
  	"speaker_id" uuid,
  	"reference" varchar,
  	"cite" varchar,
  	"checked_against" varchar,
  	"checked_by" varchar,
  	"checked_on" timestamp(3) with time zone,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "quotes_locales" (
  	"text" varchar,
  	"translator" varchar,
  	"work" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_quotes_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "quotes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_quotes_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_original" varchar,
  	"version_original_language" "enum__quotes_v_version_original_language",
  	"version_transliteration" varchar,
  	"version_speaker_id" uuid,
  	"version_reference" varchar,
  	"version_cite" varchar,
  	"version_checked_against" varchar,
  	"version_checked_by" varchar,
  	"version_checked_on" timestamp(3) with time zone,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__quotes_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_quotes_v_locales" (
  	"version_text" varchar,
  	"version_translator" varchar,
  	"version_work" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__quotes_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_quotes_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "redirects" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"from" varchar NOT NULL,
  	"to_type" "enum_redirects_to_type" DEFAULT 'reference',
  	"to_url" varchar,
  	"type" "enum_redirects_type" DEFAULT '307' NOT NULL,
  	"active" boolean DEFAULT true,
  	"origin" "enum_redirects_origin" DEFAULT 'editor' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"events_id" uuid,
  	"products_id" uuid,
  	"legal_documents_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"publication_entries_id" uuid,
  	"locations_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "forms_blocks_checkbox" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"default_value" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_checkbox_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_country" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_country_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_email" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_email_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_message" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_message_locales" (
  	"message" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_number" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"default_value" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_number_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_select_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"answer_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "forms_blocks_select_options_locales" (
  	"label" varchar NOT NULL,
  	"answer" varchar,
  	"answer_link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_select" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"placeholder" varchar,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_select_locales" (
  	"label" varchar,
  	"default_value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_state" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_state_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_text_locales" (
  	"label" varchar,
  	"default_value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_blocks_textarea" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"width" numeric,
  	"required" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "forms_blocks_textarea_locales" (
  	"label" varchar,
  	"default_value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"email_to" varchar,
  	"cc" varchar,
  	"bcc" varchar,
  	"reply_to" varchar,
  	"email_from" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "forms_emails_locales" (
  	"subject" varchar DEFAULT 'You''ve received a new message.' NOT NULL,
  	"message" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_routes_to" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"email" varchar,
  	"location_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "forms_routes" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"field" varchar,
  	"equals" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "forms" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"confirmation_type" "enum_forms_confirmation_type" DEFAULT 'message',
  	"redirect_url" varchar,
  	"do_not_record_sender" boolean DEFAULT false,
  	"keep_for" "enum_forms_keep_for" DEFAULT '180',
  	"suggest_pages" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "forms_locales" (
  	"submit_button_label" varchar,
  	"confirmation_message" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "forms_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "form_submissions_submission_data" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"field" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "form_submissions" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"form_id" uuid NOT NULL,
  	"locale" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "form_submissions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "publications" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"kind" varchar DEFAULT 'periodical',
  	"cover_id" uuid,
  	"volume" varchar,
  	"published_on" timestamp(3) with time zone,
  	"provenance" "enum_publications_provenance" DEFAULT 'authored',
  	"original_id" uuid,
  	"epub_changed_at" timestamp(3) with time zone,
  	"epub_generated_at" timestamp(3) with time zone,
  	"access" "enum_publications_access" DEFAULT 'member',
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "publications_locales" (
  	"title" varchar,
  	"summary" jsonb,
  	"edition" varchar,
  	"meta_title" varchar,
  	"meta_image_id" uuid,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_publications_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "publications_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "_publications_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_slug" varchar,
  	"version_kind" varchar DEFAULT 'periodical',
  	"version_cover_id" uuid,
  	"version_volume" varchar,
  	"version_published_on" timestamp(3) with time zone,
  	"version_provenance" "enum__publications_v_version_provenance" DEFAULT 'authored',
  	"version_original_id" uuid,
  	"version_epub_changed_at" timestamp(3) with time zone,
  	"version_epub_generated_at" timestamp(3) with time zone,
  	"version_access" "enum__publications_v_version_access" DEFAULT 'member',
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__publications_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_publications_v_locales" (
  	"version_title" varchar,
  	"version_summary" jsonb,
  	"version_edition" varchar,
  	"version_meta_title" varchar,
  	"version_meta_image_id" uuid,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__publications_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_publications_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "publication_entries" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"parent_id" uuid,
  	"slug" varchar,
  	"publication_id" uuid,
  	"path" varchar,
  	"series_id" uuid,
  	"part" numeric,
  	"provenance" "enum_publication_entries_provenance" DEFAULT 'authored',
  	"page_range" varchar,
  	"access" "enum_publication_entries_access" DEFAULT 'member',
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "publication_entries_locales" (
  	"title" varchar,
  	"standfirst" varchar,
  	"body" jsonb,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_publication_entries_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "publication_entries_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "_publication_entries_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version__order" varchar,
  	"version_parent_id" uuid,
  	"version_slug" varchar,
  	"version_publication_id" uuid,
  	"version_path" varchar,
  	"version_series_id" uuid,
  	"version_part" numeric,
  	"version_provenance" "enum__publication_entries_v_version_provenance" DEFAULT 'authored',
  	"version_page_range" varchar,
  	"version_access" "enum__publication_entries_v_version_access" DEFAULT 'member',
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__publication_entries_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_publication_entries_v_locales" (
  	"version_title" varchar,
  	"version_standfirst" varchar,
  	"version_body" jsonb,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__publication_entries_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_publication_entries_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "series" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"slug" varchar NOT NULL,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "series_locales" (
  	"title" varchar NOT NULL,
  	"description" jsonb,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "series_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "publication_files" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"publication_id" uuid NOT NULL,
  	"kind" "enum_publication_files_kind" DEFAULT 'original' NOT NULL,
  	"locale" varchar,
  	"built_from" timestamp(3) with time zone,
  	"access" "enum_publication_files_access" DEFAULT 'member',
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"_stored" boolean,
  	"_transforms" jsonb,
  	"original_filename" varchar,
  	"original_url" varchar,
  	"original_mime_type" varchar,
  	"original_filesize" numeric,
  	"original_width" numeric,
  	"original_height" numeric,
  	"original_prefix" varchar,
  	"original__objectkey" varchar,
  	"original__stored" boolean,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "publication_files_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "locations_phones" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"number" varchar NOT NULL,
  	"country" varchar,
  	"ext" varchar,
  	"national_number" varchar,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "locations_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_locations_hours_days",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "locations_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"opens" varchar,
  	"closes" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "locations_hours_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "locations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"main" boolean DEFAULT false,
  	"main_key" varchar,
  	"time_zone" "enum_locations_time_zone",
  	"legal_entity_id" uuid,
  	"hero_image_id" uuid,
  	"address_street_address" varchar,
  	"address_extended_address" varchar,
  	"address_dependent_locality" varchar,
  	"address_city" varchar,
  	"address_state" varchar,
  	"address_postal_code" varchar,
  	"address_country" "enum_locations_address_country",
  	"address_apple_maps_auid" varchar,
  	"address_google_maps_place_id" varchar,
  	"address_open_street_map_id" varchar,
  	"address_latitude" numeric,
  	"address_longitude" numeric,
  	"address_address_validation_status" varchar,
  	"address_address_validation_checked_at" timestamp(3) with time zone,
  	"email" varchar,
  	"slug" varchar NOT NULL,
  	"self_service_deadline_hours" numeric,
  	"guest_contact_name" varchar,
  	"guest_contact_email" varchar,
  	"guest_contact_phone" varchar,
  	"waiver_rule" "enum_locations_waiver_rule",
  	"waiver_id" uuid,
  	"offers_pickup" boolean DEFAULT false,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "locations_locales" (
  	"description" jsonb,
  	"alternate_name" varchar,
  	"contained_in_place" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "locations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "legal_entities" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"legal_name" varchar NOT NULL,
  	"tax_id" varchar,
  	"mailing_address_street_address" varchar,
  	"mailing_address_extended_address" varchar,
  	"mailing_address_dependent_locality" varchar,
  	"mailing_address_city" varchar,
  	"mailing_address_state" varchar,
  	"mailing_address_postal_code" varchar,
  	"mailing_address_country" "enum_legal_entities_mailing_address_country",
  	"tax_status" "enum_legal_entities_tax_status",
  	"religious_benefits_only" boolean DEFAULT false,
  	"acknowledgment" varchar,
  	"signature" varchar,
  	"signatory_name" varchar,
  	"signatory_title" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "legal_entities_locales" (
  	"tax_statement" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "legal_entities_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "activities_repeats_days" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_activities_repeats_days",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "activities_times" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"start" varchar,
  	"end" varchar,
  	"from" "enum_activities_times_from",
  	"until" "enum_activities_times_until",
  	"_uuid" varchar
  );
  
  CREATE TABLE "activities" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid NOT NULL,
  	"attendance" "enum_activities_attendance" DEFAULT 'in-person',
  	"link" varchar,
  	"repeats_every" "enum_activities_repeats_every" DEFAULT 'week',
  	"repeats_week" "enum_activities_repeats_week",
  	"repeats_day" "enum_activities_repeats_day",
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "activities_locales" (
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"how_to_join" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "activities_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"biographies_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "donations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"public_id" varchar,
  	"donor_id" uuid,
  	"email" varchar NOT NULL,
  	"name" varchar,
  	"preferred_locale" varchar,
  	"location_id" uuid NOT NULL,
  	"receipted_by" "enum_donations_receipted_by" DEFAULT 'organization',
  	"receipted_by_name" varchar,
  	"receipting_entity_id" uuid,
  	"amount" numeric NOT NULL,
  	"covered_fee" numeric,
  	"currency" "enum_donations_currency" DEFAULT 'usd' NOT NULL,
  	"method" "enum_donations_method" NOT NULL,
  	"status" "enum_donations_status" DEFAULT 'completed' NOT NULL,
  	"refunded_amount" numeric,
  	"donated_at" timestamp(3) with time zone NOT NULL,
  	"time_zone" varchar,
  	"external_reference" varchar,
  	"processor_reference" varchar,
  	"processor_method" varchar,
  	"given_with" varchar,
  	"given_with_value" numeric,
  	"note" varchar,
  	"receipt_sent" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "donations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_donations_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_public_id" varchar,
  	"version_donor_id" uuid,
  	"version_email" varchar NOT NULL,
  	"version_name" varchar,
  	"version_preferred_locale" varchar,
  	"version_location_id" uuid NOT NULL,
  	"version_receipted_by" "enum__donations_v_version_receipted_by" DEFAULT 'organization',
  	"version_receipted_by_name" varchar,
  	"version_receipting_entity_id" uuid,
  	"version_amount" numeric NOT NULL,
  	"version_covered_fee" numeric,
  	"version_currency" "enum__donations_v_version_currency" DEFAULT 'usd' NOT NULL,
  	"version_method" "enum__donations_v_version_method" NOT NULL,
  	"version_status" "enum__donations_v_version_status" DEFAULT 'completed' NOT NULL,
  	"version_refunded_amount" numeric,
  	"version_donated_at" timestamp(3) with time zone NOT NULL,
  	"version_time_zone" varchar,
  	"version_external_reference" varchar,
  	"version_processor_reference" varchar,
  	"version_processor_method" varchar,
  	"version_given_with" varchar,
  	"version_given_with_value" numeric,
  	"version_note" varchar,
  	"version_receipt_sent" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_donations_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "recurring_donations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"donor_id" uuid,
  	"email" varchar NOT NULL,
  	"name" varchar,
  	"preferred_locale" varchar,
  	"location_id" uuid NOT NULL,
  	"processor" "enum_recurring_donations_processor" DEFAULT 'stripe' NOT NULL,
  	"processor_reference" varchar,
  	"amount" numeric NOT NULL,
  	"covered_fee" numeric,
  	"currency" "enum_recurring_donations_currency" DEFAULT 'usd' NOT NULL,
  	"interval" "enum_recurring_donations_interval" DEFAULT 'month' NOT NULL,
  	"status" "enum_recurring_donations_status" DEFAULT 'active' NOT NULL,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"time_zone" varchar,
  	"canceled_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "recurring_donations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "events_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"start_time" timestamp(3) with time zone,
  	"starttime_tz" "enum_events_sessions_starttime_tz",
  	"end_time" timestamp(3) with time zone,
  	"endtime_tz" "enum_events_sessions_endtime_tz",
  	"capacity" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "events_sessions_locales" (
  	"label" varchar,
  	"place" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "events_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "events_links_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "events" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"location_id" uuid,
  	"cancelled" boolean DEFAULT false,
  	"start_time" timestamp(3) with time zone,
  	"end_time" timestamp(3) with time zone,
  	"registration_open" boolean DEFAULT true,
  	"hero_image_id" uuid,
  	"attendance" "enum_events_attendance" DEFAULT 'whole-event',
  	"self_service_deadline_hours" numeric,
  	"reminder_hours_before" numeric,
  	"largest_party" numeric,
  	"party_ask_names" boolean DEFAULT false,
  	"party_count_minors" boolean DEFAULT true,
  	"check_in_opens_minutes_before" numeric,
  	"waiver_rule" "enum_events_waiver_rule",
  	"waiver_id" uuid,
  	"lodging_offer" "enum_events_lodging_offer" DEFAULT 'none',
  	"lodging_nights" "enum_events_lodging_nights" DEFAULT 'fixed',
  	"lodging_pricing_mode" "enum_events_lodging_pricing_mode" DEFAULT 'inherit',
  	"lodging_pricing_currency" "enum_events_lodging_pricing_currency" DEFAULT 'usd',
  	"lodging_pricing_unit" "enum_events_lodging_pricing_unit" DEFAULT 'per-person',
  	"lodging_pricing_amount" numeric,
  	"lodging_pricing_minimum" numeric,
  	"lodging_pricing_maximum" numeric,
  	"lodging_pricing_settlement" "enum_events_lodging_pricing_settlement" DEFAULT 'on-arrival',
  	"lodging_pricing_payment_reminder_days" numeric,
  	"pricing_mode" "enum_events_pricing_mode" DEFAULT 'free',
  	"pricing_currency" "enum_events_pricing_currency" DEFAULT 'usd',
  	"pricing_unit" "enum_events_pricing_unit" DEFAULT 'per-person',
  	"pricing_amount" numeric,
  	"pricing_minimum" numeric,
  	"pricing_maximum" numeric,
  	"pricing_settlement" "enum_events_pricing_settlement" DEFAULT 'on-arrival',
  	"pricing_payment_reminder_days" numeric,
  	"pricing_invites_gift" boolean DEFAULT false,
  	"pricing_requires_staff_confirmation" boolean DEFAULT false,
  	"newsletter_send_on_publish" boolean DEFAULT true,
  	"newsletter_visibility" "enum_events_newsletter_visibility" DEFAULT 'both',
  	"newsletter_first_published_at" timestamp(3) with time zone,
  	"newsletter_remind_days_before" numeric,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "events_locales" (
  	"title" varchar,
  	"venue" varchar,
  	"description" jsonb,
  	"meta_title" varchar,
  	"meta_image_id" uuid,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_events_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "events_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid,
  	"stay_types_id" uuid,
  	"tags_id" uuid
  );
  
  CREATE TABLE "_events_v_version_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"start_time" timestamp(3) with time zone,
  	"starttime_tz" "enum__events_v_version_sessions_starttime_tz",
  	"end_time" timestamp(3) with time zone,
  	"endtime_tz" "enum__events_v_version_sessions_endtime_tz",
  	"capacity" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_events_v_version_sessions_locales" (
  	"label" varchar,
  	"place" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_events_v_version_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_events_v_version_links_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_events_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_slug" varchar,
  	"version_location_id" uuid,
  	"version_cancelled" boolean DEFAULT false,
  	"version_start_time" timestamp(3) with time zone,
  	"version_end_time" timestamp(3) with time zone,
  	"version_registration_open" boolean DEFAULT true,
  	"version_hero_image_id" uuid,
  	"version_attendance" "enum__events_v_version_attendance" DEFAULT 'whole-event',
  	"version_self_service_deadline_hours" numeric,
  	"version_reminder_hours_before" numeric,
  	"version_largest_party" numeric,
  	"version_party_ask_names" boolean DEFAULT false,
  	"version_party_count_minors" boolean DEFAULT true,
  	"version_check_in_opens_minutes_before" numeric,
  	"version_waiver_rule" "enum__events_v_version_waiver_rule",
  	"version_waiver_id" uuid,
  	"version_lodging_offer" "enum__events_v_version_lodging_offer" DEFAULT 'none',
  	"version_lodging_nights" "enum__events_v_version_lodging_nights" DEFAULT 'fixed',
  	"version_lodging_pricing_mode" "enum__events_v_version_lodging_pricing_mode" DEFAULT 'inherit',
  	"version_lodging_pricing_currency" "enum__events_v_version_lodging_pricing_currency" DEFAULT 'usd',
  	"version_lodging_pricing_unit" "enum__events_v_version_lodging_pricing_unit" DEFAULT 'per-person',
  	"version_lodging_pricing_amount" numeric,
  	"version_lodging_pricing_minimum" numeric,
  	"version_lodging_pricing_maximum" numeric,
  	"version_lodging_pricing_settlement" "enum__events_v_version_lodging_pricing_settlement" DEFAULT 'on-arrival',
  	"version_lodging_pricing_payment_reminder_days" numeric,
  	"version_pricing_mode" "enum__events_v_version_pricing_mode" DEFAULT 'free',
  	"version_pricing_currency" "enum__events_v_version_pricing_currency" DEFAULT 'usd',
  	"version_pricing_unit" "enum__events_v_version_pricing_unit" DEFAULT 'per-person',
  	"version_pricing_amount" numeric,
  	"version_pricing_minimum" numeric,
  	"version_pricing_maximum" numeric,
  	"version_pricing_settlement" "enum__events_v_version_pricing_settlement" DEFAULT 'on-arrival',
  	"version_pricing_payment_reminder_days" numeric,
  	"version_pricing_invites_gift" boolean DEFAULT false,
  	"version_pricing_requires_staff_confirmation" boolean DEFAULT false,
  	"version_newsletter_send_on_publish" boolean DEFAULT true,
  	"version_newsletter_visibility" "enum__events_v_version_newsletter_visibility" DEFAULT 'both',
  	"version_newsletter_first_published_at" timestamp(3) with time zone,
  	"version_newsletter_remind_days_before" numeric,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__events_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_events_v_locales" (
  	"version_title" varchar,
  	"version_venue" varchar,
  	"version_description" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_image_id" uuid,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__events_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_events_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid,
  	"stay_types_id" uuid,
  	"tags_id" uuid
  );
  
  CREATE TABLE "registrations_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"session" varchar NOT NULL,
  	"label" varchar,
  	"start_time" timestamp(3) with time zone NOT NULL,
  	"end_time" timestamp(3) with time zone NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "registrations_party" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"age_group" "enum_registrations_party_age_group" NOT NULL,
  	"gender" "enum_registrations_party_gender",
  	"account_id" uuid,
  	"needs_bed" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "registrations_payment_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL,
  	"method" "enum_registrations_payment_entries_method" NOT NULL,
  	"received_at" timestamp(3) with time zone,
  	"reference" varchar,
  	"note" varchar,
  	"source" "enum_registrations_payment_entries_source" DEFAULT 'staff',
  	"processor_method" varchar,
  	"entered_by_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "registrations_check_ins" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"session" varchar NOT NULL,
  	"party_member" varchar,
  	"name" varchar NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "registrations_override_seats" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"session" varchar,
  	"label" varchar,
  	"held" numeric,
  	"capacity" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "registrations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"event_id" uuid NOT NULL,
  	"customer_id" uuid,
  	"guest_name" varchar,
  	"guest_email" varchar,
  	"guest_phone" varchar,
  	"guest_honorific" varchar,
  	"guest_address_street_address" varchar,
  	"guest_address_extended_address" varchar,
  	"guest_address_dependent_locality" varchar,
  	"guest_address_city" varchar,
  	"guest_address_state" varchar,
  	"guest_address_postal_code" varchar,
  	"guest_address_country" "enum_registrations_guest_address_country",
  	"guest_locale" varchar,
  	"guest_notes" varchar,
  	"booked_by_id" uuid,
  	"public_id" varchar,
  	"check_in_code" varchar,
  	"status" "enum_registrations_status" DEFAULT 'pending' NOT NULL,
  	"start_time" timestamp(3) with time zone,
  	"end_time" timestamp(3) with time zone,
  	"gender" "enum_registrations_gender",
  	"guest_count" numeric,
  	"lodging_requested" boolean DEFAULT false,
  	"lodging_check_in" timestamp(3) with time zone,
  	"lodging_check_out" timestamp(3) with time zone,
  	"lodging_chosen_amount" numeric,
  	"reservation_id" uuid,
  	"payment_status" "enum_registrations_payment_status" DEFAULT 'none',
  	"payment_settlement" "enum_registrations_payment_settlement",
  	"payment_currency" "enum_registrations_payment_currency" DEFAULT 'usd',
  	"payment_amount_agreed" numeric DEFAULT 0,
  	"payment_amount_paid" numeric DEFAULT 0,
  	"payment_declared_method" "enum_registrations_payment_declared_method",
  	"payment_reminder_sent_at" timestamp(3) with time zone,
  	"payment_report_id" uuid,
  	"payment_gift" numeric DEFAULT 0,
  	"payment_gift_given" boolean DEFAULT false,
  	"payment_discount_reason" varchar,
  	"payment_processor" "enum_registrations_payment_processor",
  	"payment_checkout_id" varchar,
  	"payment_payment_id" varchar,
  	"payment_processing_payment_id" varchar,
  	"waiver_accepted" boolean DEFAULT false,
  	"waiver_accepted_at" timestamp(3) with time zone,
  	"waiver_locale" varchar,
  	"waiver_accepted_by_id" uuid,
  	"waiver_hash" varchar,
  	"waiver_snapshot_id" uuid,
  	"reminder_sent_at" timestamp(3) with time zone,
  	"vouch_by_id" uuid,
  	"vouch_at" timestamp(3) with time zone,
  	"vouch_reason" varchar,
  	"override_reason" varchar,
  	"override_by_id" uuid,
  	"override_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "registrations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "waiver_snapshots" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"event_id" uuid,
  	"document_id" uuid,
  	"version" varchar,
  	"effective_date" timestamp(3) with time zone,
  	"frozen_at" timestamp(3) with time zone NOT NULL,
  	"hash" varchar NOT NULL,
  	"content" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stay_types" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"duration" numeric DEFAULT 1440 NOT NULL,
  	"duration_type" "enum_stay_types_duration_type" DEFAULT 'flexible' NOT NULL,
  	"price" numeric,
  	"buffer_time_before" numeric DEFAULT 0,
  	"buffer_time_after" numeric DEFAULT 0,
  	"allow_guest_booking" "enum_stay_types_allow_guest_booking" DEFAULT 'inherit',
  	"active" boolean DEFAULT true,
  	"pricing_mode" "enum_stay_types_pricing_mode" DEFAULT 'free' NOT NULL,
  	"pricing_currency" "enum_stay_types_pricing_currency" DEFAULT 'usd',
  	"pricing_unit" "enum_stay_types_pricing_unit" DEFAULT 'per-person',
  	"pricing_amount" numeric,
  	"pricing_minimum" numeric,
  	"pricing_maximum" numeric,
  	"pricing_settlement" "enum_stay_types_pricing_settlement" DEFAULT 'on-arrival',
  	"pricing_payment_reminder_days" numeric,
  	"pricing_invites_gift" boolean DEFAULT false,
  	"night_value" numeric,
  	"waiver_rule" "enum_stay_types_waiver_rule",
  	"waiver_id" uuid,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stay_types_locales" (
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "stay_types_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"stay_rooms_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "stay_rooms" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"active" boolean DEFAULT true,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"capacity_mode" "enum_stay_rooms_capacity_mode" DEFAULT 'per-reservation',
  	"timezone" varchar,
  	"resource_type" "enum_stay_rooms_resource_type" DEFAULT 'staff',
  	"booking_lock" varchar,
  	"location_id" uuid NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stay_rooms_locales" (
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "stay_rooms_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"stay_types_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "schedules_recurring_slots" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"day" "enum_schedules_recurring_slots_day",
  	"start_time" varchar,
  	"end_time" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "schedules_manual_slots" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone,
  	"start_time" varchar,
  	"end_time" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "schedules_exceptions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"end_date" timestamp(3) with time zone,
  	"type" "enum_schedules_exceptions_type",
  	"reason" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "schedules" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"resource_id" uuid NOT NULL,
  	"schedule_type" "enum_schedules_schedule_type" DEFAULT 'recurring',
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "schedules_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "reservations_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"resource_id" uuid NOT NULL,
  	"service_id" uuid,
  	"start_time" timestamp(3) with time zone,
  	"end_time" timestamp(3) with time zone,
  	"guest_count" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "reservations_party" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"age_group" "enum_reservations_party_age_group" NOT NULL,
  	"gender" "enum_reservations_party_gender",
  	"account_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "reservations_payment_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL,
  	"method" "enum_reservations_payment_entries_method" NOT NULL,
  	"received_at" timestamp(3) with time zone,
  	"reference" varchar,
  	"note" varchar,
  	"source" "enum_reservations_payment_entries_source" DEFAULT 'staff',
  	"processor_method" varchar,
  	"entered_by_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "reservations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"service_id" uuid NOT NULL,
  	"resource_id" uuid NOT NULL,
  	"customer_id" uuid,
  	"guest_name" varchar,
  	"guest_email" varchar,
  	"guest_phone" varchar,
  	"guest_honorific" varchar,
  	"guest_address_street_address" varchar,
  	"guest_address_extended_address" varchar,
  	"guest_address_dependent_locality" varchar,
  	"guest_address_city" varchar,
  	"guest_address_state" varchar,
  	"guest_address_postal_code" varchar,
  	"guest_address_country" "enum_reservations_guest_address_country",
  	"guest_locale" varchar,
  	"guest_notes" varchar,
  	"start_time" timestamp(3) with time zone NOT NULL,
  	"end_time" timestamp(3) with time zone,
  	"status" "enum_reservations_status" DEFAULT 'pending',
  	"cancellation_reason" varchar,
  	"guest_count" numeric DEFAULT 1,
  	"notes" varchar,
  	"idempotency_key" varchar,
  	"location_id" uuid,
  	"booked_by_id" uuid,
  	"gender" "enum_reservations_gender",
  	"purpose" "enum_reservations_purpose",
  	"purpose_other" varchar,
  	"reference" varchar,
  	"travel_notes" varchar,
  	"waiver_accepted" boolean DEFAULT false,
  	"waiver_accepted_at" timestamp(3) with time zone,
  	"waiver_accepted_by_id" uuid,
  	"coordinator_id" uuid,
  	"payment_status" "enum_reservations_payment_status" DEFAULT 'none',
  	"payment_settlement" "enum_reservations_payment_settlement",
  	"payment_currency" "enum_reservations_payment_currency" DEFAULT 'usd',
  	"payment_amount_agreed" numeric DEFAULT 0,
  	"payment_amount_paid" numeric DEFAULT 0,
  	"payment_declared_method" "enum_reservations_payment_declared_method",
  	"payment_reminder_sent_at" timestamp(3) with time zone,
  	"payment_report_id" uuid,
  	"payment_gift" numeric DEFAULT 0,
  	"payment_gift_given" boolean DEFAULT false,
  	"payment_discount_reason" varchar,
  	"payment_processor" "enum_reservations_payment_processor",
  	"payment_checkout_id" varchar,
  	"payment_payment_id" varchar,
  	"payment_processing_payment_id" varchar,
  	"free_stay" boolean DEFAULT false,
  	"checked_in_at" timestamp(3) with time zone,
  	"checked_in_by_id" uuid,
  	"checked_out_at" timestamp(3) with time zone,
  	"checked_out_by_id" uuid,
  	"waiver_snapshot_id" uuid,
  	"registration_id" uuid,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reservations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "categories" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"slug" varchar NOT NULL,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "categories_locales" (
  	"title" varchar NOT NULL,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "categories_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "product_collections" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"slug" varchar NOT NULL,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_collections_locales" (
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "product_collections_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "coupons" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"kind" "enum_coupons_kind" DEFAULT 'percent' NOT NULL,
  	"value" numeric NOT NULL,
  	"max_redemptions" numeric,
  	"redemptions" numeric DEFAULT 0,
  	"valid_from" timestamp(3) with time zone,
  	"valid_until" timestamp(3) with time zone,
  	"customer_id" uuid,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "coupons_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "variants_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "variants_identifiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum_variants_identifiers_type" DEFAULT 'isbn',
  	"label" varchar,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "variants_inventory_by_location" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"quantity" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "variants" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_id" uuid,
  	"price_in_u_s_d_enabled" boolean,
  	"price_in_u_s_d" numeric,
  	"sku" varchar,
  	"compare_at_price" numeric,
  	"scan_code" varchar,
  	"scan_code_format" "enum_variants_scan_code_format" DEFAULT 'qr',
  	"weight" numeric,
  	"track_stock" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "variants_locales" (
  	"description" varchar,
  	"_status" "enum_variants_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "variants_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" uuid
  );
  
  CREATE TABLE "_variants_v_version_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_variants_v_version_identifiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum__variants_v_version_identifiers_type" DEFAULT 'isbn',
  	"label" varchar,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_variants_v_version_inventory_by_location" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"quantity" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_variants_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_title" varchar,
  	"version_product_id" uuid,
  	"version_price_in_u_s_d_enabled" boolean,
  	"version_price_in_u_s_d" numeric,
  	"version_sku" varchar,
  	"version_compare_at_price" numeric,
  	"version_scan_code" varchar,
  	"version_scan_code_format" "enum__variants_v_version_scan_code_format" DEFAULT 'qr',
  	"version_weight" numeric,
  	"version_track_stock" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__variants_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_variants_v_locales" (
  	"version_description" varchar,
  	"version__status" "enum__variants_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_variants_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" uuid
  );
  
  CREATE TABLE "variant_types" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "variant_options" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_variantoptions_options_order" varchar,
  	"variant_type_id" uuid NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "products_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "products_identifiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum_products_identifiers_type" DEFAULT 'isbn',
  	"label" varchar,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "products_bundle_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid,
  	"quantity" numeric DEFAULT 1,
  	"_uuid" varchar
  );
  
  CREATE TABLE "products_inventory_by_location" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"quantity" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "products" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"sku" varchar,
  	"scan_code" varchar,
  	"scan_code_format" "enum_products_scan_code_format" DEFAULT 'qr',
  	"weight" numeric,
  	"tax_class" varchar,
  	"is_bundle" boolean DEFAULT false,
  	"track_stock" boolean DEFAULT false,
  	"enable_variants" boolean,
  	"price_in_u_s_d_enabled" boolean,
  	"price_in_u_s_d" numeric,
  	"compare_at_price" numeric,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "products_locales" (
  	"title" varchar,
  	"description" jsonb,
  	"meta_title" varchar,
  	"meta_image_id" uuid,
  	"meta_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"_status" "enum_products_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" uuid,
  	"product_collections_id" uuid,
  	"variant_types_id" uuid
  );
  
  CREATE TABLE "_products_v_version_images" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"media_id" uuid,
  	"is_primary" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_identifiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"type" "enum__products_v_version_identifiers_type" DEFAULT 'isbn',
  	"label" varchar,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_bundle_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid,
  	"quantity" numeric DEFAULT 1,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_inventory_by_location" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid,
  	"quantity" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"parent_id" uuid,
  	"version_slug" varchar,
  	"version_sku" varchar,
  	"version_scan_code" varchar,
  	"version_scan_code_format" "enum__products_v_version_scan_code_format" DEFAULT 'qr',
  	"version_weight" numeric,
  	"version_tax_class" varchar,
  	"version_is_bundle" boolean DEFAULT false,
  	"version_track_stock" boolean DEFAULT false,
  	"version_enable_variants" boolean,
  	"version_price_in_u_s_d_enabled" boolean,
  	"version_price_in_u_s_d" numeric,
  	"version_compare_at_price" numeric,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"published_locale" "enum__products_v_published_locale",
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_products_v_locales" (
  	"version_title" varchar,
  	"version_description" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_image_id" uuid,
  	"version_meta_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"version__status" "enum__products_v_version_status" DEFAULT 'draft',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" uuid,
  	"product_collections_id" uuid,
  	"variant_types_id" uuid
  );
  
  CREATE TABLE "carts_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid,
  	"variant_id" uuid,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "carts" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"secret" varchar,
  	"customer_id" uuid,
  	"purchased_at" timestamp(3) with time zone,
  	"subtotal" numeric,
  	"currency" "enum_carts_currency" DEFAULT 'USD',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid,
  	"variant_id" uuid,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "orders_lines_discounts" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" "enum_orders_lines_discounts_kind" NOT NULL,
  	"label" varchar NOT NULL,
  	"amount" numeric NOT NULL,
  	"percent" numeric,
  	"coupon_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "orders_payment_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL,
  	"method" "enum_orders_payment_entries_method" NOT NULL,
  	"received_at" timestamp(3) with time zone,
  	"reference" varchar,
  	"note" varchar,
  	"source" "enum_orders_payment_entries_source" DEFAULT 'staff',
  	"processor_method" varchar,
  	"entered_by_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "orders_stock_taken" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid NOT NULL,
  	"variant_id" uuid,
  	"location_id" uuid NOT NULL,
  	"quantity" numeric NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "orders" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"customer_id" uuid,
  	"customer_email" varchar NOT NULL,
  	"customer_name" varchar,
  	"preferred_locale" varchar,
  	"device_timezone" varchar,
  	"status" "enum_orders_status" DEFAULT 'processing',
  	"amount" numeric,
  	"currency" "enum_orders_currency" DEFAULT 'USD',
  	"shipping_address_title" varchar,
  	"shipping_address_first_name" varchar,
  	"shipping_address_last_name" varchar,
  	"shipping_address_company" varchar,
  	"shipping_address_address_line1" varchar,
  	"shipping_address_address_line2" varchar,
  	"shipping_address_city" varchar,
  	"shipping_address_state" varchar,
  	"shipping_address_postal_code" varchar,
  	"shipping_address_country" varchar,
  	"shipping_address_phone" varchar,
  	"terms_accepted_version" varchar,
  	"terms_accepted_version_id" varchar,
  	"terms_accepted_at" timestamp(3) with time zone,
  	"lines_subtotal" numeric,
  	"lines_total" numeric,
  	"lines_tax_rate" numeric,
  	"lines_tax_amount" numeric,
  	"lines_tax_included" boolean,
  	"lines_shipping_label" varchar,
  	"lines_shipping_amount" numeric,
  	"lines_shipping_weight" numeric,
  	"payment_status" "enum_orders_payment_status" DEFAULT 'authorized',
  	"payment_method" varchar,
  	"payment_card_brand" varchar,
  	"payment_card_last4" varchar,
  	"payment_refunded_amount" numeric,
  	"payment_processor_method" varchar,
  	"payment_authorized_at" timestamp(3) with time zone,
  	"payment_capture_by" timestamp(3) with time zone,
  	"payment_paid_at" timestamp(3) with time zone,
  	"payment_pay_again_by" timestamp(3) with time zone,
  	"payment_report_id" uuid,
  	"fulfillment_method" "enum_orders_fulfillment_method" DEFAULT 'ship' NOT NULL,
  	"pickup_location_id" uuid,
  	"contact_phone" varchar,
  	"note" varchar,
  	"fulfillment_status" "enum_orders_fulfillment_status" DEFAULT 'pending' NOT NULL,
  	"fulfillment_tracking_reference" varchar,
  	"fulfillment_fulfilled_at" timestamp(3) with time zone,
  	"stock_returned_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"transactions_id" uuid
  );
  
  CREATE TABLE "transactions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"product_id" uuid,
  	"variant_id" uuid,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "transactions_lines_discounts" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" "enum_transactions_lines_discounts_kind" NOT NULL,
  	"label" varchar NOT NULL,
  	"amount" numeric NOT NULL,
  	"percent" numeric,
  	"coupon_id" uuid,
  	"_uuid" varchar
  );
  
  CREATE TABLE "transactions" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"payment_method" "enum_transactions_payment_method",
  	"stripe_customer_i_d" varchar,
  	"stripe_payment_intent_i_d" varchar,
  	"stripe_checkout_session_i_d" varchar,
  	"pickup_agreed_at" timestamp(3) with time zone,
  	"status" "enum_transactions_status" DEFAULT 'pending' NOT NULL,
  	"customer_id" uuid,
  	"customer_email" varchar,
  	"customer_name" varchar,
  	"preferred_locale" varchar,
  	"device_timezone" varchar,
  	"order_id" uuid,
  	"cart_id" uuid,
  	"amount" numeric,
  	"currency" "enum_transactions_currency" DEFAULT 'USD',
  	"shipping_address_title" varchar,
  	"shipping_address_first_name" varchar,
  	"shipping_address_last_name" varchar,
  	"shipping_address_company" varchar,
  	"shipping_address_address_line1" varchar,
  	"shipping_address_address_line2" varchar,
  	"shipping_address_city" varchar,
  	"shipping_address_state" varchar,
  	"shipping_address_postal_code" varchar,
  	"shipping_address_country" varchar,
  	"shipping_address_phone" varchar,
  	"terms_accepted_version" varchar,
  	"terms_accepted_version_id" varchar,
  	"terms_accepted_at" timestamp(3) with time zone,
  	"lines_subtotal" numeric,
  	"lines_total" numeric,
  	"lines_tax_rate" numeric,
  	"lines_tax_amount" numeric,
  	"lines_tax_included" boolean,
  	"lines_shipping_label" varchar,
  	"lines_shipping_amount" numeric,
  	"lines_shipping_weight" numeric,
  	"fulfillment_method" "enum_transactions_fulfillment_method" DEFAULT 'ship' NOT NULL,
  	"pickup_location_id" uuid,
  	"contact_phone" varchar,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "issues" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"kind" "enum_issues_kind" NOT NULL,
  	"reason" varchar,
  	"except" jsonb,
  	"status" "enum_issues_status" DEFAULT 'scheduled' NOT NULL,
  	"send_at" timestamp(3) with time zone,
  	"content" jsonb,
  	"recipient_count" numeric,
  	"sent_count" numeric DEFAULT 0,
  	"failed_count" numeric DEFAULT 0,
  	"last_recipient_id" varchar,
  	"started_at" timestamp(3) with time zone,
  	"sent_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "issues_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" uuid,
  	"events_id" uuid,
  	"tags_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "subscribers_subscriptions" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"tag_id" uuid NOT NULL,
  	"status" "enum_subscribers_subscriptions_status" DEFAULT 'pending' NOT NULL,
  	"requested_at" timestamp(3) with time zone,
  	"confirmed_at" timestamp(3) with time zone,
  	"unsubscribed_at" timestamp(3) with time zone,
  	"source" varchar,
  	"notice_version" varchar,
  	"locale" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "subscribers" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"name" varchar,
  	"preferred_locale" varchar,
  	"account_id" uuid,
  	"confirmation_token_hash" varchar,
  	"confirmation_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "subscribers_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "suppressions" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"reason" "enum_suppressions_reason" NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "suppressions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "search_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"relation_to" varchar,
  	"tag_id" varchar,
  	"title" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "search" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"priority" numeric,
  	"slug" varchar,
  	"access" varchar,
  	"author_names" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "search_locales" (
  	"title" varchar,
  	"body_text" varchar,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_image_id" uuid,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "search_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"events_id" uuid,
  	"products_id" uuid,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"legal_documents_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"publication_entries_id" uuid,
  	"locations_id" uuid
  );
  
  CREATE TABLE "payload_kv" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb NOT NULL,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb,
  	"parent_task_slug" "enum_payload_jobs_log_parent_task_slug",
  	"parent_task_i_d" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"meta" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing_until" timestamp(3) with time zone,
  	"processing_token" varchar,
  	"concurrency_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" uuid,
  	"media_folders_id" uuid,
  	"users_id" uuid,
  	"pending_email_links_id" uuid,
  	"user_documents_id" uuid,
  	"user_journal_id" uuid,
  	"user_merge_requests_id" uuid,
  	"user_notes_id" uuid,
  	"sessions_id" uuid,
  	"accounts_id" uuid,
  	"verifications_id" uuid,
  	"passkeys_id" uuid,
  	"two_factors_id" uuid,
  	"rate_limits_id" uuid,
  	"incoming_payments_id" uuid,
  	"payer_pairings_id" uuid,
  	"payment_reports_id" uuid,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"tags_id" uuid,
  	"legal_documents_id" uuid,
  	"albums_id" uuid,
  	"album_photos_id" uuid,
  	"biographies_id" uuid,
  	"places_id" uuid,
  	"facilities_id" uuid,
  	"timeline_entries_id" uuid,
  	"quotes_id" uuid,
  	"redirects_id" uuid,
  	"forms_id" uuid,
  	"form_submissions_id" uuid,
  	"publications_id" uuid,
  	"publication_entries_id" uuid,
  	"series_id" uuid,
  	"publication_files_id" uuid,
  	"locations_id" uuid,
  	"legal_entities_id" uuid,
  	"activities_id" uuid,
  	"donations_id" uuid,
  	"recurring_donations_id" uuid,
  	"events_id" uuid,
  	"registrations_id" uuid,
  	"waiver_snapshots_id" uuid,
  	"stay_types_id" uuid,
  	"stay_rooms_id" uuid,
  	"schedules_id" uuid,
  	"reservations_id" uuid,
  	"categories_id" uuid,
  	"product_collections_id" uuid,
  	"coupons_id" uuid,
  	"variants_id" uuid,
  	"variant_types_id" uuid,
  	"variant_options_id" uuid,
  	"products_id" uuid,
  	"carts_id" uuid,
  	"orders_id" uuid,
  	"transactions_id" uuid,
  	"issues_id" uuid,
  	"subscribers_id" uuid,
  	"suppressions_id" uuid,
  	"search_id" uuid
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "meta" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"site_twitter_handle" varchar,
  	"default_og_image_id" uuid,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "meta_locales" (
  	"site_name" varchar NOT NULL,
  	"site_name_short" varchar,
  	"site_description" varchar,
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "meta_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_meta_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"version_site_twitter_handle" varchar,
  	"version_default_og_image_id" uuid,
  	"version_source_updated_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_meta_v_locales" (
  	"version_site_name" varchar NOT NULL,
  	"version_site_name_short" varchar,
  	"version_site_description" varchar,
  	"version_locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_meta_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "payment_instructions_methods_offered_for" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_payment_instructions_methods_offered_for",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payment_instructions_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"method" "enum_payment_instructions_methods_method" NOT NULL,
  	"payee" varchar,
  	"mail_to" varchar,
  	"handle" varchar,
  	"recipient_name" varchar,
  	"link" varchar,
  	"qr_id" uuid,
  	"bank_details" "enum_payment_instructions_methods_bank_details" DEFAULT 'on-request',
  	"contact" varchar,
  	"account_name" varchar,
  	"bank_name" varchar,
  	"routing_number" varchar,
  	"account_number" varchar,
  	"swift" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payment_instructions_methods_locales" (
  	"name" varchar,
  	"where" varchar,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "payment_instructions_giving_ways" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" "enum_payment_instructions_giving_ways_kind" NOT NULL,
  	"name" varchar,
  	"link" varchar,
  	"contact" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payment_instructions_giving_ways_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "payment_instructions_paypal_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid NOT NULL,
  	"link" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "payment_instructions" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "payment_instructions_locales" (
  	"giving_introduction" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "payment_instructions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "_payment_instructions_v_version_methods_offered_for" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum__payment_instructions_v_version_methods_offered_for",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_payment_instructions_v_version_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"method" "enum__payment_instructions_v_version_methods_method" NOT NULL,
  	"payee" varchar,
  	"mail_to" varchar,
  	"handle" varchar,
  	"recipient_name" varchar,
  	"link" varchar,
  	"qr_id" uuid,
  	"bank_details" "enum__payment_instructions_v_version_methods_bank_details" DEFAULT 'on-request',
  	"contact" varchar,
  	"account_name" varchar,
  	"bank_name" varchar,
  	"routing_number" varchar,
  	"account_number" varchar,
  	"swift" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_payment_instructions_v_version_methods_locales" (
  	"name" varchar,
  	"where" varchar,
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_payment_instructions_v_version_giving_ways" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"kind" "enum__payment_instructions_v_version_giving_ways_kind" NOT NULL,
  	"name" varchar,
  	"link" varchar,
  	"contact" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_payment_instructions_v_version_giving_ways_locales" (
  	"note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_payment_instructions_paypal_links_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"location_id" uuid NOT NULL,
  	"link" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_payment_instructions_v" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_payment_instructions_v_locales" (
  	"version_giving_introduction" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "_payment_instructions_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "header_nav_items_panel_groups_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"icon" "enum_header_nav_items_panel_groups_items_icon",
  	"icon_media_id" uuid,
  	"link_type" "enum_header_nav_items_panel_groups_items_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "header_nav_items_panel_groups_items_locales" (
  	"link_label" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_nav_items_panel_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "header_nav_items_panel_groups_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_blocks_nav_promo" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"image_id" uuid,
  	"link_type" "enum_header_blocks_nav_promo_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "header_blocks_nav_promo_locales" (
  	"eyebrow" varchar,
  	"heading" varchar NOT NULL,
  	"body" varchar,
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_blocks_listing_filters_posts_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_header_blocks_listing_filters_posts_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "header_blocks_listing_filters_places_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_header_blocks_listing_filters_places_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "header_blocks_listing_filters_facilities_kind" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_header_blocks_listing_filters_facilities_kind",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "header_blocks_listing" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"_path" text NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"source" "enum_header_blocks_listing_source" DEFAULT 'collection',
  	"collection" varchar,
  	"sort" "enum_header_blocks_listing_sort" DEFAULT 'default',
  	"filters_pages_parent_id" uuid,
  	"filters_posts_event_id" uuid,
  	"filters_places_parent_id" uuid,
  	"filters_facilities_parent_id" uuid,
  	"filters_timeline_entries_place_id" uuid,
  	"filters_albums_event_id" uuid,
  	"filters_album_photos_album_id" uuid,
  	"window_from" timestamp(3) with time zone,
  	"window_until" timestamp(3) with time zone,
  	"window_this_month" boolean,
  	"view" varchar DEFAULT 'cards' NOT NULL,
  	"variant" varchar,
  	"limit" numeric DEFAULT 6,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "header_blocks_listing_locales" (
  	"intro_content" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_nav_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_header_nav_items_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"panel_layout" varchar DEFAULT 'described',
  	"panel_cta_link_type" "enum_header_nav_items_panel_cta_link_type" DEFAULT 'reference',
  	"panel_cta_link_new_tab" boolean,
  	"panel_cta_link_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "header_nav_items_locales" (
  	"label" varchar NOT NULL,
  	"link_label" varchar,
  	"panel_heading" varchar,
  	"panel_intro" varchar,
  	"panel_cta_link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_ctas" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_header_ctas_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"appearance" "enum_header_ctas_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "header_ctas_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_notifications" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"tone" "enum_header_notifications_tone" DEFAULT 'info',
  	"dismissible" boolean DEFAULT true,
  	"_uuid" varchar
  );
  
  CREATE TABLE "header_notifications_locales" (
  	"message" jsonb NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "header_locales" (
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "header_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"events_id" uuid,
  	"locations_id" uuid,
  	"tags_id" uuid,
  	"biographies_id" uuid,
  	"places_id" uuid,
  	"facilities_id" uuid,
  	"timeline_entries_id" uuid,
  	"quotes_id" uuid,
  	"album_photos_id" uuid,
  	"activities_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "footer_content_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"size" "enum_footer_content_columns_size" DEFAULT 'oneQuarter',
  	"_uuid" varchar
  );
  
  CREATE TABLE "footer_content_columns_locales" (
  	"rich_text" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer_navigation_groups_navigation_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_footer_navigation_groups_navigation_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "footer_navigation_groups_navigation_links_locales" (
  	"link_label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer_navigation_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "footer_navigation_groups_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer_utility_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_type" "enum_footer_utility_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "footer_utility_links_locales" (
  	"link_label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer_social_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"link_network" "enum_footer_social_links_link_network" NOT NULL,
  	"link_url" varchar NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "footer_social_links_locales" (
  	"link_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"source_updated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "footer_locales" (
  	"locale_synced_at" timestamp(3) with time zone,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "footer_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" uuid,
  	"posts_id" uuid,
  	"albums_id" uuid,
  	"publications_id" uuid,
  	"events_id" uuid,
  	"users_id" uuid
  );
  
  CREATE TABLE "store_settings_volume_tiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"threshold" numeric NOT NULL,
  	"percent" numeric NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "store_settings_shipping_rates_countries" (
  	"order" integer NOT NULL,
  	"parent_id" uuid NOT NULL,
  	"value" "enum_store_settings_shipping_rates_countries",
  	"id" uuid PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "store_settings_shipping_rates_bands" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"up_to" numeric NOT NULL,
  	"amount" numeric NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "store_settings_shipping_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"free_above" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "store_settings_shipping_rates_locales" (
  	"label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" uuid NOT NULL
  );
  
  CREATE TABLE "store_settings_tax_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" uuid NOT NULL,
  	"id" uuid PRIMARY KEY NOT NULL,
  	"country" "enum_store_settings_tax_rates_country" NOT NULL,
  	"region" varchar,
  	"tax_class" varchar,
  	"percent" numeric NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "store_settings" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"prices_include_tax" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "store_settings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" uuid NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" uuid
  );
  
  CREATE TABLE "payload_jobs_stats" (
  	"id" uuid PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "media" ADD CONSTRAINT "media_folder_id_media_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."media_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media_locales" ADD CONSTRAINT "media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_texts" ADD CONSTRAINT "media_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_rels" ADD CONSTRAINT "media_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_rels" ADD CONSTRAINT "media_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_folders" ADD CONSTRAINT "media_folders_folder_id_media_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."media_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media_folders_rels" ADD CONSTRAINT "media_folders_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."media_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_folders_rels" ADD CONSTRAINT "media_folders_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_grants" ADD CONSTRAINT "users_grants_granted_by_id_users_id_fk" FOREIGN KEY ("granted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_grants" ADD CONSTRAINT "users_grants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_relationships" ADD CONSTRAINT "users_relationships_related_user_id_users_id_fk" FOREIGN KEY ("related_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_relationships" ADD CONSTRAINT "users_relationships_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_relationship_invitations" ADD CONSTRAINT "users_relationship_invitations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_emails" ADD CONSTRAINT "users_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_addresses" ADD CONSTRAINT "users_addresses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_phones" ADD CONSTRAINT "users_phones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pending_email_links" ADD CONSTRAINT "pending_email_links_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_documents" ADD CONSTRAINT "user_documents_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_documents_rels" ADD CONSTRAINT "user_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."user_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_documents_rels" ADD CONSTRAINT "user_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_journal" ADD CONSTRAINT "user_journal_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_journal_rels" ADD CONSTRAINT "user_journal_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."user_journal"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_journal_rels" ADD CONSTRAINT "user_journal_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_merge_requests" ADD CONSTRAINT "user_merge_requests_survivor_id_users_id_fk" FOREIGN KEY ("survivor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_merge_requests" ADD CONSTRAINT "user_merge_requests_loser_id_users_id_fk" FOREIGN KEY ("loser_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_merge_requests_rels" ADD CONSTRAINT "user_merge_requests_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."user_merge_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_merge_requests_rels" ADD CONSTRAINT "user_merge_requests_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_notes" ADD CONSTRAINT "user_notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_notes_rels" ADD CONSTRAINT "user_notes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."user_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_notes_rels" ADD CONSTRAINT "user_notes_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "passkeys" ADD CONSTRAINT "passkeys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "two_factors" ADD CONSTRAINT "two_factors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "incoming_payments_reverses" ADD CONSTRAINT "incoming_payments_reverses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."incoming_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "incoming_payments_allocations" ADD CONSTRAINT "incoming_payments_allocations_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."incoming_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "incoming_payments" ADD CONSTRAINT "incoming_payments_allocated_by_id_users_id_fk" FOREIGN KEY ("allocated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "incoming_payments_rels" ADD CONSTRAINT "incoming_payments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."incoming_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "incoming_payments_rels" ADD CONSTRAINT "incoming_payments_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payer_pairings" ADD CONSTRAINT "payer_pairings_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payer_pairings" ADD CONSTRAINT "payer_pairings_confirmed_by_id_users_id_fk" FOREIGN KEY ("confirmed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payer_pairings_rels" ADD CONSTRAINT "payer_pairings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payer_pairings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payer_pairings_rels" ADD CONSTRAINT "payer_pairings_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_reports" ADD CONSTRAINT "payment_reports_member_id_users_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_reports" ADD CONSTRAINT "payment_reports_incoming_payment_id_incoming_payments_id_fk" FOREIGN KEY ("incoming_payment_id") REFERENCES "public"."incoming_payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_reports" ADD CONSTRAINT "payment_reports_resolved_by_id_users_id_fk" FOREIGN KEY ("resolved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_reports_rels" ADD CONSTRAINT "payment_reports_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payment_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_reports_rels" ADD CONSTRAINT "payment_reports_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_hero_links" ADD CONSTRAINT "pages_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_hero_links_locales" ADD CONSTRAINT "pages_hero_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_hero_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cta_links" ADD CONSTRAINT "pages_blocks_cta_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cta_links_locales" ADD CONSTRAINT "pages_blocks_cta_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cta_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cta" ADD CONSTRAINT "pages_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cta_locales" ADD CONSTRAINT "pages_blocks_cta_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_content_columns" ADD CONSTRAINT "pages_blocks_content_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_content_columns_locales" ADD CONSTRAINT "pages_blocks_content_columns_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_content_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_content" ADD CONSTRAINT "pages_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_media_block" ADD CONSTRAINT "pages_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_media_block" ADD CONSTRAINT "pages_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_quote" ADD CONSTRAINT "pages_blocks_quote_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_quote" ADD CONSTRAINT "pages_blocks_quote_source_id_biographies_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_quote" ADD CONSTRAINT "pages_blocks_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_quote_locales" ADD CONSTRAINT "pages_blocks_quote_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_quote"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_person_facts" ADD CONSTRAINT "pages_blocks_person_facts_biography_id_biographies_id_fk" FOREIGN KEY ("biography_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_person_facts" ADD CONSTRAINT "pages_blocks_person_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery_pictures" ADD CONSTRAINT "pages_blocks_gallery_pictures_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery_pictures" ADD CONSTRAINT "pages_blocks_gallery_pictures_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery_pictures_locales" ADD CONSTRAINT "pages_blocks_gallery_pictures_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_gallery_pictures"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_gallery" ADD CONSTRAINT "pages_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed" ADD CONSTRAINT "pages_blocks_video_embed_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed" ADD CONSTRAINT "pages_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_video_embed_locales" ADD CONSTRAINT "pages_blocks_video_embed_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_video_embed"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_documents_items" ADD CONSTRAINT "pages_blocks_documents_items_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_documents_items" ADD CONSTRAINT "pages_blocks_documents_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_documents_items_locales" ADD CONSTRAINT "pages_blocks_documents_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_documents_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_documents" ADD CONSTRAINT "pages_blocks_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_documents_locales" ADD CONSTRAINT "pages_blocks_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_form_block" ADD CONSTRAINT "pages_blocks_form_block_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_form_block" ADD CONSTRAINT "pages_blocks_form_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_form_block_locales" ADD CONSTRAINT "pages_blocks_form_block_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_form_block"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing_filters_posts_kind" ADD CONSTRAINT "pages_blocks_listing_filters_posts_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing_filters_places_kind" ADD CONSTRAINT "pages_blocks_listing_filters_places_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing_filters_facilities_kind" ADD CONSTRAINT "pages_blocks_listing_filters_facilities_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_pages_parent_id_pages_id_fk" FOREIGN KEY ("filters_pages_parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_posts_event_id_events_id_fk" FOREIGN KEY ("filters_posts_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_places_parent_id_places_id_fk" FOREIGN KEY ("filters_places_parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_albums_event_id_events_id_fk" FOREIGN KEY ("filters_albums_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_album_photos_album_id_albums_id_fk" FOREIGN KEY ("filters_album_photos_album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_facilities_parent_id_f_c023f992_fk" FOREIGN KEY ("filters_facilities_parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing" ADD CONSTRAINT "pages_blocks_listing_filters_timeline_entries_place_a192caa5_fk" FOREIGN KEY ("filters_timeline_entries_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_listing_locales" ADD CONSTRAINT "pages_blocks_listing_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_location_header" ADD CONSTRAINT "pages_blocks_location_header_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_location_header" ADD CONSTRAINT "pages_blocks_location_header_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_poster_image_id_media_id_fk" FOREIGN KEY ("hero_poster_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_timeline_entries_fk" FOREIGN KEY ("timeline_entries_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_album_photos_fk" FOREIGN KEY ("album_photos_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_activities_fk" FOREIGN KEY ("activities_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_links" ADD CONSTRAINT "_pages_v_version_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_links_locales" ADD CONSTRAINT "_pages_v_version_hero_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_version_hero_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta_links" ADD CONSTRAINT "_pages_v_blocks_cta_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta_links_locales" ADD CONSTRAINT "_pages_v_blocks_cta_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cta_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta" ADD CONSTRAINT "_pages_v_blocks_cta_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cta_locales" ADD CONSTRAINT "_pages_v_blocks_cta_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_content_columns" ADD CONSTRAINT "_pages_v_blocks_content_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_content_columns_locales" ADD CONSTRAINT "_pages_v_blocks_content_columns_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_content_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_content" ADD CONSTRAINT "_pages_v_blocks_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_media_block" ADD CONSTRAINT "_pages_v_blocks_media_block_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_media_block" ADD CONSTRAINT "_pages_v_blocks_media_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_quote" ADD CONSTRAINT "_pages_v_blocks_quote_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_quote" ADD CONSTRAINT "_pages_v_blocks_quote_source_id_biographies_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_quote" ADD CONSTRAINT "_pages_v_blocks_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_quote_locales" ADD CONSTRAINT "_pages_v_blocks_quote_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_quote"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_person_facts" ADD CONSTRAINT "_pages_v_blocks_person_facts_biography_id_biographies_id_fk" FOREIGN KEY ("biography_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_person_facts" ADD CONSTRAINT "_pages_v_blocks_person_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery_pictures" ADD CONSTRAINT "_pages_v_blocks_gallery_pictures_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery_pictures" ADD CONSTRAINT "_pages_v_blocks_gallery_pictures_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery_pictures_locales" ADD CONSTRAINT "_pages_v_blocks_gallery_pictures_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_gallery_pictures"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_gallery" ADD CONSTRAINT "_pages_v_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD CONSTRAINT "_pages_v_blocks_video_embed_poster_id_media_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed" ADD CONSTRAINT "_pages_v_blocks_video_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_video_embed_locales" ADD CONSTRAINT "_pages_v_blocks_video_embed_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_video_embed"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_documents_items" ADD CONSTRAINT "_pages_v_blocks_documents_items_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_documents_items" ADD CONSTRAINT "_pages_v_blocks_documents_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_documents_items_locales" ADD CONSTRAINT "_pages_v_blocks_documents_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_documents_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_documents" ADD CONSTRAINT "_pages_v_blocks_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_documents_locales" ADD CONSTRAINT "_pages_v_blocks_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_form_block" ADD CONSTRAINT "_pages_v_blocks_form_block_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_form_block" ADD CONSTRAINT "_pages_v_blocks_form_block_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_form_block_locales" ADD CONSTRAINT "_pages_v_blocks_form_block_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_form_block"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing_filters_posts_kind" ADD CONSTRAINT "_pages_v_blocks_listing_filters_posts_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing_filters_places_kind" ADD CONSTRAINT "_pages_v_blocks_listing_filters_places_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing_filters_facilities_kind" ADD CONSTRAINT "_pages_v_blocks_listing_filters_facilities_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_pages_parent_id_pages_id_fk" FOREIGN KEY ("filters_pages_parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_posts_event_id_events_id_fk" FOREIGN KEY ("filters_posts_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_places_parent_id_places_id_fk" FOREIGN KEY ("filters_places_parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_albums_event_id_events_id_fk" FOREIGN KEY ("filters_albums_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_facilities_parent_i_7fa45246_fk" FOREIGN KEY ("filters_facilities_parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_timeline_entries_pl_74f24641_fk" FOREIGN KEY ("filters_timeline_entries_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing" ADD CONSTRAINT "_pages_v_blocks_listing_filters_album_photos_album__de1cf818_fk" FOREIGN KEY ("filters_album_photos_album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_listing_locales" ADD CONSTRAINT "_pages_v_blocks_listing_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_location_header" ADD CONSTRAINT "_pages_v_blocks_location_header_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_location_header" ADD CONSTRAINT "_pages_v_blocks_location_header_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_parent_id_pages_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_poster_image_id_media_id_fk" FOREIGN KEY ("version_hero_poster_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_timeline_entries_fk" FOREIGN KEY ("timeline_entries_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_album_photos_fk" FOREIGN KEY ("album_photos_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_activities_fk" FOREIGN KEY ("activities_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_printed_byline" ADD CONSTRAINT "posts_printed_byline_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_printed_byline_locales" ADD CONSTRAINT "posts_printed_byline_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts_printed_byline"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_locales" ADD CONSTRAINT "posts_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "posts_locales" ADD CONSTRAINT "posts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_version_printed_byline" ADD CONSTRAINT "_posts_v_version_printed_byline_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_version_printed_byline_locales" ADD CONSTRAINT "_posts_v_version_printed_byline_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v_version_printed_byline"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_parent_id_posts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_event_id_events_id_fk" FOREIGN KEY ("version_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_locales" ADD CONSTRAINT "_posts_v_locales_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v_locales" ADD CONSTRAINT "_posts_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_posts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tags" ADD CONSTRAINT "tags_parent_id_tags_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tags"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tags_locales" ADD CONSTRAINT "tags_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tags_rels" ADD CONSTRAINT "tags_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tags_rels" ADD CONSTRAINT "tags_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_documents_locales" ADD CONSTRAINT "legal_documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_documents_rels" ADD CONSTRAINT "legal_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_documents_rels" ADD CONSTRAINT "legal_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_legal_documents_v" ADD CONSTRAINT "_legal_documents_v_parent_id_legal_documents_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_legal_documents_v_locales" ADD CONSTRAINT "_legal_documents_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_legal_documents_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_legal_documents_v_rels" ADD CONSTRAINT "_legal_documents_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_legal_documents_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_legal_documents_v_rels" ADD CONSTRAINT "_legal_documents_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums" ADD CONSTRAINT "albums_consent_by_id_users_id_fk" FOREIGN KEY ("consent_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "albums" ADD CONSTRAINT "albums_cover_id_album_photos_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."album_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "albums" ADD CONSTRAINT "albums_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "albums" ADD CONSTRAINT "albums_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "albums_locales" ADD CONSTRAINT "albums_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums_rels" ADD CONSTRAINT "albums_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums_rels" ADD CONSTRAINT "albums_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "albums_rels" ADD CONSTRAINT "albums_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_parent_id_albums_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_version_consent_by_id_users_id_fk" FOREIGN KEY ("version_consent_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_version_cover_id_album_photos_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."album_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v" ADD CONSTRAINT "_albums_v_version_event_id_events_id_fk" FOREIGN KEY ("version_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_albums_v_locales" ADD CONSTRAINT "_albums_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_albums_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v_rels" ADD CONSTRAINT "_albums_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_albums_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v_rels" ADD CONSTRAINT "_albums_v_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_albums_v_rels" ADD CONSTRAINT "_albums_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "album_photos" ADD CONSTRAINT "album_photos_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "album_photos" ADD CONSTRAINT "album_photos_review_by_id_users_id_fk" FOREIGN KEY ("review_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "album_photos_locales" ADD CONSTRAINT "album_photos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "album_photos_texts" ADD CONSTRAINT "album_photos_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "album_photos_rels" ADD CONSTRAINT "album_photos_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "album_photos_rels" ADD CONSTRAINT "album_photos_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "album_photos_rels" ADD CONSTRAINT "album_photos_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "biographies" ADD CONSTRAINT "biographies_portrait_id_media_id_fk" FOREIGN KEY ("portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "biographies" ADD CONSTRAINT "biographies_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "biographies_locales" ADD CONSTRAINT "biographies_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "biographies_rels" ADD CONSTRAINT "biographies_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "biographies_rels" ADD CONSTRAINT "biographies_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_biographies_v" ADD CONSTRAINT "_biographies_v_parent_id_biographies_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_biographies_v" ADD CONSTRAINT "_biographies_v_version_portrait_id_media_id_fk" FOREIGN KEY ("version_portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_biographies_v" ADD CONSTRAINT "_biographies_v_version_link_page_id_pages_id_fk" FOREIGN KEY ("version_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_biographies_v_locales" ADD CONSTRAINT "_biographies_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_biographies_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_biographies_v_rels" ADD CONSTRAINT "_biographies_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_biographies_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_biographies_v_rels" ADD CONSTRAINT "_biographies_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "places" ADD CONSTRAINT "places_parent_id_places_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "places" ADD CONSTRAINT "places_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "places" ADD CONSTRAINT "places_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "places_locales" ADD CONSTRAINT "places_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "places_rels" ADD CONSTRAINT "places_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "places_rels" ADD CONSTRAINT "places_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_parent_id_places_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_version_parent_id_places_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_version_picture_id_media_id_fk" FOREIGN KEY ("version_picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_version_link_page_id_pages_id_fk" FOREIGN KEY ("version_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v_locales" ADD CONSTRAINT "_places_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_places_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v_rels" ADD CONSTRAINT "_places_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_places_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v_rels" ADD CONSTRAINT "_places_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_hours_days" ADD CONSTRAINT "facilities_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."facilities_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_hours" ADD CONSTRAINT "facilities_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_hours_locales" ADD CONSTRAINT "facilities_hours_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."facilities_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_parent_id_facilities_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities_locales" ADD CONSTRAINT "facilities_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_rels" ADD CONSTRAINT "facilities_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_rels" ADD CONSTRAINT "facilities_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_version_hours_days" ADD CONSTRAINT "_facilities_v_version_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_facilities_v_version_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_version_hours" ADD CONSTRAINT "_facilities_v_version_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_facilities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_version_hours_locales" ADD CONSTRAINT "_facilities_v_version_hours_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_facilities_v_version_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_parent_id_facilities_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_parent_id_facilities_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_picture_id_media_id_fk" FOREIGN KEY ("version_picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_link_page_id_pages_id_fk" FOREIGN KEY ("version_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v_locales" ADD CONSTRAINT "_facilities_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_facilities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_rels" ADD CONSTRAINT "_facilities_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_facilities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_rels" ADD CONSTRAINT "_facilities_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "timeline_entries" ADD CONSTRAINT "timeline_entries_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "timeline_entries_locales" ADD CONSTRAINT "timeline_entries_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "timeline_entries_rels" ADD CONSTRAINT "timeline_entries_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "timeline_entries_rels" ADD CONSTRAINT "timeline_entries_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "timeline_entries_rels" ADD CONSTRAINT "timeline_entries_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v" ADD CONSTRAINT "_timeline_entries_v_parent_id_timeline_entries_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."timeline_entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v" ADD CONSTRAINT "_timeline_entries_v_version_picture_id_media_id_fk" FOREIGN KEY ("version_picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v" ADD CONSTRAINT "_timeline_entries_v_version_place_id_places_id_fk" FOREIGN KEY ("version_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v" ADD CONSTRAINT "_timeline_entries_v_version_link_page_id_pages_id_fk" FOREIGN KEY ("version_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v" ADD CONSTRAINT "_timeline_entries_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v_locales" ADD CONSTRAINT "_timeline_entries_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_timeline_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v_rels" ADD CONSTRAINT "_timeline_entries_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_timeline_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v_rels" ADD CONSTRAINT "_timeline_entries_v_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_timeline_entries_v_rels" ADD CONSTRAINT "_timeline_entries_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "quotes" ADD CONSTRAINT "quotes_speaker_id_biographies_id_fk" FOREIGN KEY ("speaker_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "quotes_locales" ADD CONSTRAINT "quotes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "quotes_rels" ADD CONSTRAINT "quotes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "quotes_rels" ADD CONSTRAINT "quotes_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_quotes_v" ADD CONSTRAINT "_quotes_v_parent_id_quotes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."quotes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_quotes_v" ADD CONSTRAINT "_quotes_v_version_speaker_id_biographies_id_fk" FOREIGN KEY ("version_speaker_id") REFERENCES "public"."biographies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_quotes_v_locales" ADD CONSTRAINT "_quotes_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_quotes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_quotes_v_rels" ADD CONSTRAINT "_quotes_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_quotes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_quotes_v_rels" ADD CONSTRAINT "_quotes_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_legal_documents_fk" FOREIGN KEY ("legal_documents_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_publication_entries_fk" FOREIGN KEY ("publication_entries_id") REFERENCES "public"."publication_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_checkbox" ADD CONSTRAINT "forms_blocks_checkbox_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_checkbox_locales" ADD CONSTRAINT "forms_blocks_checkbox_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_checkbox"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_country" ADD CONSTRAINT "forms_blocks_country_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_country_locales" ADD CONSTRAINT "forms_blocks_country_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_country"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_email" ADD CONSTRAINT "forms_blocks_email_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_email_locales" ADD CONSTRAINT "forms_blocks_email_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_email"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_message" ADD CONSTRAINT "forms_blocks_message_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_message_locales" ADD CONSTRAINT "forms_blocks_message_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_message"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_number" ADD CONSTRAINT "forms_blocks_number_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_number_locales" ADD CONSTRAINT "forms_blocks_number_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_number"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_options" ADD CONSTRAINT "forms_blocks_select_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_select"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_options_locales" ADD CONSTRAINT "forms_blocks_select_options_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_select_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select" ADD CONSTRAINT "forms_blocks_select_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_select_locales" ADD CONSTRAINT "forms_blocks_select_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_select"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_state" ADD CONSTRAINT "forms_blocks_state_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_state_locales" ADD CONSTRAINT "forms_blocks_state_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_state"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_text" ADD CONSTRAINT "forms_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_text_locales" ADD CONSTRAINT "forms_blocks_text_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_text"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_textarea" ADD CONSTRAINT "forms_blocks_textarea_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_blocks_textarea_locales" ADD CONSTRAINT "forms_blocks_textarea_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_blocks_textarea"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_emails" ADD CONSTRAINT "forms_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_emails_locales" ADD CONSTRAINT "forms_emails_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_routes_to" ADD CONSTRAINT "forms_routes_to_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "forms_routes_to" ADD CONSTRAINT "forms_routes_to_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms_routes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_routes" ADD CONSTRAINT "forms_routes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_locales" ADD CONSTRAINT "forms_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_rels" ADD CONSTRAINT "forms_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "forms_rels" ADD CONSTRAINT "forms_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "form_submissions_submission_data" ADD CONSTRAINT "form_submissions_submission_data_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."form_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "form_submissions" ADD CONSTRAINT "form_submissions_form_id_forms_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."forms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "form_submissions_rels" ADD CONSTRAINT "form_submissions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."form_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "form_submissions_rels" ADD CONSTRAINT "form_submissions_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publications" ADD CONSTRAINT "publications_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publications" ADD CONSTRAINT "publications_original_id_publication_files_id_fk" FOREIGN KEY ("original_id") REFERENCES "public"."publication_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publications_locales" ADD CONSTRAINT "publications_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publications_locales" ADD CONSTRAINT "publications_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publications_rels" ADD CONSTRAINT "publications_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publications_rels" ADD CONSTRAINT "publications_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publications_rels" ADD CONSTRAINT "publications_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publications_v" ADD CONSTRAINT "_publications_v_parent_id_publications_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publications_v" ADD CONSTRAINT "_publications_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publications_v" ADD CONSTRAINT "_publications_v_version_original_id_publication_files_id_fk" FOREIGN KEY ("version_original_id") REFERENCES "public"."publication_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publications_v_locales" ADD CONSTRAINT "_publications_v_locales_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publications_v_locales" ADD CONSTRAINT "_publications_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_publications_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publications_v_rels" ADD CONSTRAINT "_publications_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_publications_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publications_v_rels" ADD CONSTRAINT "_publications_v_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publications_v_rels" ADD CONSTRAINT "_publications_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_entries" ADD CONSTRAINT "publication_entries_parent_id_publication_entries_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publication_entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publication_entries" ADD CONSTRAINT "publication_entries_publication_id_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."publications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publication_entries" ADD CONSTRAINT "publication_entries_series_id_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."series"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publication_entries_locales" ADD CONSTRAINT "publication_entries_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."publication_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_entries_rels" ADD CONSTRAINT "publication_entries_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publication_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_entries_rels" ADD CONSTRAINT "publication_entries_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_entries_rels" ADD CONSTRAINT "publication_entries_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publication_entries_v" ADD CONSTRAINT "_publication_entries_v_parent_id_publication_entries_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publication_entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publication_entries_v" ADD CONSTRAINT "_publication_entries_v_version_series_id_series_id_fk" FOREIGN KEY ("version_series_id") REFERENCES "public"."series"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publication_entries_v" ADD CONSTRAINT "_publication_entries_v_version_parent_id_publicatio_29a9ec32_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."publication_entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publication_entries_v" ADD CONSTRAINT "_publication_entries_v_version_publication_id_publi_5bd36098_fk" FOREIGN KEY ("version_publication_id") REFERENCES "public"."publications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_publication_entries_v_locales" ADD CONSTRAINT "_publication_entries_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_publication_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publication_entries_v_rels" ADD CONSTRAINT "_publication_entries_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_publication_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publication_entries_v_rels" ADD CONSTRAINT "_publication_entries_v_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_publication_entries_v_rels" ADD CONSTRAINT "_publication_entries_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "series_locales" ADD CONSTRAINT "series_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."series"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "series_rels" ADD CONSTRAINT "series_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."series"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "series_rels" ADD CONSTRAINT "series_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_files" ADD CONSTRAINT "publication_files_publication_id_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."publications"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "publication_files_rels" ADD CONSTRAINT "publication_files_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."publication_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "publication_files_rels" ADD CONSTRAINT "publication_files_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_phones" ADD CONSTRAINT "locations_phones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_hours_days" ADD CONSTRAINT "locations_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."locations_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_hours" ADD CONSTRAINT "locations_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_hours_locales" ADD CONSTRAINT "locations_hours_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."locations_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations" ADD CONSTRAINT "locations_legal_entity_id_legal_entities_id_fk" FOREIGN KEY ("legal_entity_id") REFERENCES "public"."legal_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "locations" ADD CONSTRAINT "locations_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "locations" ADD CONSTRAINT "locations_waiver_id_legal_documents_id_fk" FOREIGN KEY ("waiver_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "locations_locales" ADD CONSTRAINT "locations_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_rels" ADD CONSTRAINT "locations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "locations_rels" ADD CONSTRAINT "locations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_entities_locales" ADD CONSTRAINT "legal_entities_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."legal_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_entities_rels" ADD CONSTRAINT "legal_entities_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."legal_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "legal_entities_rels" ADD CONSTRAINT "legal_entities_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities_repeats_days" ADD CONSTRAINT "activities_repeats_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities_times" ADD CONSTRAINT "activities_times_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities" ADD CONSTRAINT "activities_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "activities_locales" ADD CONSTRAINT "activities_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities_rels" ADD CONSTRAINT "activities_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities_rels" ADD CONSTRAINT "activities_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "activities_rels" ADD CONSTRAINT "activities_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_users_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "donations" ADD CONSTRAINT "donations_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "donations" ADD CONSTRAINT "donations_receipting_entity_id_legal_entities_id_fk" FOREIGN KEY ("receipting_entity_id") REFERENCES "public"."legal_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "donations_rels" ADD CONSTRAINT "donations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."donations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "donations_rels" ADD CONSTRAINT "donations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_donations_v" ADD CONSTRAINT "_donations_v_parent_id_donations_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."donations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_donations_v" ADD CONSTRAINT "_donations_v_version_donor_id_users_id_fk" FOREIGN KEY ("version_donor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_donations_v" ADD CONSTRAINT "_donations_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_donations_v" ADD CONSTRAINT "_donations_v_version_receipting_entity_id_legal_entities_id_fk" FOREIGN KEY ("version_receipting_entity_id") REFERENCES "public"."legal_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_donations_v_rels" ADD CONSTRAINT "_donations_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_donations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_donations_v_rels" ADD CONSTRAINT "_donations_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "recurring_donations" ADD CONSTRAINT "recurring_donations_donor_id_users_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "recurring_donations" ADD CONSTRAINT "recurring_donations_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "recurring_donations_rels" ADD CONSTRAINT "recurring_donations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."recurring_donations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "recurring_donations_rels" ADD CONSTRAINT "recurring_donations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_sessions" ADD CONSTRAINT "events_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_sessions_locales" ADD CONSTRAINT "events_sessions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_links" ADD CONSTRAINT "events_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_links_locales" ADD CONSTRAINT "events_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_waiver_id_legal_documents_id_fk" FOREIGN KEY ("waiver_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_locales" ADD CONSTRAINT "events_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_locales" ADD CONSTRAINT "events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_stay_types_fk" FOREIGN KEY ("stay_types_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_version_sessions" ADD CONSTRAINT "_events_v_version_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_version_sessions_locales" ADD CONSTRAINT "_events_v_version_sessions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v_version_sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_version_links" ADD CONSTRAINT "_events_v_version_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_version_links_locales" ADD CONSTRAINT "_events_v_version_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v_version_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_parent_id_events_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_location_id_locations_id_fk" FOREIGN KEY ("version_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_waiver_id_legal_documents_id_fk" FOREIGN KEY ("version_waiver_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v_locales" ADD CONSTRAINT "_events_v_locales_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v_locales" ADD CONSTRAINT "_events_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_rels" ADD CONSTRAINT "_events_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_rels" ADD CONSTRAINT "_events_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_rels" ADD CONSTRAINT "_events_v_rels_stay_types_fk" FOREIGN KEY ("stay_types_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_rels" ADD CONSTRAINT "_events_v_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_sessions" ADD CONSTRAINT "registrations_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_party" ADD CONSTRAINT "registrations_party_account_id_users_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations_party" ADD CONSTRAINT "registrations_party_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_payment_entries" ADD CONSTRAINT "registrations_payment_entries_entered_by_id_users_id_fk" FOREIGN KEY ("entered_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations_payment_entries" ADD CONSTRAINT "registrations_payment_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_check_ins" ADD CONSTRAINT "registrations_check_ins_by_id_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations_check_ins" ADD CONSTRAINT "registrations_check_ins_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_override_seats" ADD CONSTRAINT "registrations_override_seats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_booked_by_id_users_id_fk" FOREIGN KEY ("booked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_payment_report_id_payment_reports_id_fk" FOREIGN KEY ("payment_report_id") REFERENCES "public"."payment_reports"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_waiver_accepted_by_id_users_id_fk" FOREIGN KEY ("waiver_accepted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_waiver_snapshot_id_waiver_snapshots_id_fk" FOREIGN KEY ("waiver_snapshot_id") REFERENCES "public"."waiver_snapshots"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_vouch_by_id_users_id_fk" FOREIGN KEY ("vouch_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations" ADD CONSTRAINT "registrations_override_by_id_users_id_fk" FOREIGN KEY ("override_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "registrations_rels" ADD CONSTRAINT "registrations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "registrations_rels" ADD CONSTRAINT "registrations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "waiver_snapshots" ADD CONSTRAINT "waiver_snapshots_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "waiver_snapshots" ADD CONSTRAINT "waiver_snapshots_document_id_legal_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stay_types" ADD CONSTRAINT "stay_types_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stay_types" ADD CONSTRAINT "stay_types_waiver_id_legal_documents_id_fk" FOREIGN KEY ("waiver_id") REFERENCES "public"."legal_documents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stay_types_locales" ADD CONSTRAINT "stay_types_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_types_rels" ADD CONSTRAINT "stay_types_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_types_rels" ADD CONSTRAINT "stay_types_rels_stay_rooms_fk" FOREIGN KEY ("stay_rooms_id") REFERENCES "public"."stay_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_types_rels" ADD CONSTRAINT "stay_types_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_rooms" ADD CONSTRAINT "stay_rooms_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stay_rooms" ADD CONSTRAINT "stay_rooms_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stay_rooms_locales" ADD CONSTRAINT "stay_rooms_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stay_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_rooms_rels" ADD CONSTRAINT "stay_rooms_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."stay_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_rooms_rels" ADD CONSTRAINT "stay_rooms_rels_stay_types_fk" FOREIGN KEY ("stay_types_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stay_rooms_rels" ADD CONSTRAINT "stay_rooms_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "schedules_recurring_slots" ADD CONSTRAINT "schedules_recurring_slots_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "schedules_manual_slots" ADD CONSTRAINT "schedules_manual_slots_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "schedules_exceptions" ADD CONSTRAINT "schedules_exceptions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "schedules" ADD CONSTRAINT "schedules_resource_id_stay_rooms_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."stay_rooms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "schedules_rels" ADD CONSTRAINT "schedules_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "schedules_rels" ADD CONSTRAINT "schedules_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reservations_items" ADD CONSTRAINT "reservations_items_resource_id_stay_rooms_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."stay_rooms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations_items" ADD CONSTRAINT "reservations_items_service_id_stay_types_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."stay_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations_items" ADD CONSTRAINT "reservations_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reservations_party" ADD CONSTRAINT "reservations_party_account_id_users_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations_party" ADD CONSTRAINT "reservations_party_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reservations_payment_entries" ADD CONSTRAINT "reservations_payment_entries_entered_by_id_users_id_fk" FOREIGN KEY ("entered_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations_payment_entries" ADD CONSTRAINT "reservations_payment_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_service_id_stay_types_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."stay_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_resource_id_stay_rooms_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."stay_rooms"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_booked_by_id_users_id_fk" FOREIGN KEY ("booked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_waiver_accepted_by_id_users_id_fk" FOREIGN KEY ("waiver_accepted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_coordinator_id_users_id_fk" FOREIGN KEY ("coordinator_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_payment_report_id_payment_reports_id_fk" FOREIGN KEY ("payment_report_id") REFERENCES "public"."payment_reports"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_checked_in_by_id_users_id_fk" FOREIGN KEY ("checked_in_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_checked_out_by_id_users_id_fk" FOREIGN KEY ("checked_out_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_waiver_snapshot_id_waiver_snapshots_id_fk" FOREIGN KEY ("waiver_snapshot_id") REFERENCES "public"."waiver_snapshots"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations" ADD CONSTRAINT "reservations_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reservations_rels" ADD CONSTRAINT "reservations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reservations_rels" ADD CONSTRAINT "reservations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "categories_locales" ADD CONSTRAINT "categories_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_collections" ADD CONSTRAINT "product_collections_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_collections_locales" ADD CONSTRAINT "product_collections_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_collections_rels" ADD CONSTRAINT "product_collections_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."product_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_collections_rels" ADD CONSTRAINT "product_collections_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "coupons" ADD CONSTRAINT "coupons_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "coupons_rels" ADD CONSTRAINT "coupons_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."coupons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "coupons_rels" ADD CONSTRAINT "coupons_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_images" ADD CONSTRAINT "variants_images_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants_images" ADD CONSTRAINT "variants_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_identifiers" ADD CONSTRAINT "variants_identifiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_inventory_by_location" ADD CONSTRAINT "variants_inventory_by_location_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants_inventory_by_location" ADD CONSTRAINT "variants_inventory_by_location_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants" ADD CONSTRAINT "variants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants_locales" ADD CONSTRAINT "variants_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_version_images" ADD CONSTRAINT "_variants_v_version_images_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v_version_images" ADD CONSTRAINT "_variants_v_version_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_version_identifiers" ADD CONSTRAINT "_variants_v_version_identifiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_version_inventory_by_location" ADD CONSTRAINT "_variants_v_version_inventory_by_location_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_version_inventory_by_location" ADD CONSTRAINT "_variants_v_version_inventory_by_location_location__b14e288c_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_parent_id_variants_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_version_product_id_products_id_fk" FOREIGN KEY ("version_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v_locales" ADD CONSTRAINT "_variants_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variant_options" ADD CONSTRAINT "variant_options_variant_type_id_variant_types_id_fk" FOREIGN KEY ("variant_type_id") REFERENCES "public"."variant_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_images" ADD CONSTRAINT "products_images_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_images" ADD CONSTRAINT "products_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_identifiers" ADD CONSTRAINT "products_identifiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_bundle_items" ADD CONSTRAINT "products_bundle_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_bundle_items" ADD CONSTRAINT "products_bundle_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_inventory_by_location" ADD CONSTRAINT "products_inventory_by_location_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_inventory_by_location" ADD CONSTRAINT "products_inventory_by_location_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_locales" ADD CONSTRAINT "products_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_locales" ADD CONSTRAINT "products_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_product_collections_fk" FOREIGN KEY ("product_collections_id") REFERENCES "public"."product_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_images" ADD CONSTRAINT "_products_v_version_images_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_images" ADD CONSTRAINT "_products_v_version_images_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_identifiers" ADD CONSTRAINT "_products_v_version_identifiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_bundle_items" ADD CONSTRAINT "_products_v_version_bundle_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_bundle_items" ADD CONSTRAINT "_products_v_version_bundle_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_inventory_by_location" ADD CONSTRAINT "_products_v_version_inventory_by_location_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_inventory_by_location" ADD CONSTRAINT "_products_v_version_inventory_by_location_location__f8f6a8be_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_parent_id_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_locales" ADD CONSTRAINT "_products_v_locales_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_locales" ADD CONSTRAINT "_products_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_product_collections_fk" FOREIGN KEY ("product_collections_id") REFERENCES "public"."product_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts" ADD CONSTRAINT "carts_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_lines_discounts" ADD CONSTRAINT "orders_lines_discounts_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_lines_discounts" ADD CONSTRAINT "orders_lines_discounts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_payment_entries" ADD CONSTRAINT "orders_payment_entries_entered_by_id_users_id_fk" FOREIGN KEY ("entered_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_payment_entries" ADD CONSTRAINT "orders_payment_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_stock_taken" ADD CONSTRAINT "orders_stock_taken_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_stock_taken" ADD CONSTRAINT "orders_stock_taken_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_stock_taken" ADD CONSTRAINT "orders_stock_taken_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_stock_taken" ADD CONSTRAINT "orders_stock_taken_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_report_id_payment_reports_id_fk" FOREIGN KEY ("payment_report_id") REFERENCES "public"."payment_reports"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_pickup_location_id_locations_id_fk" FOREIGN KEY ("pickup_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_rels" ADD CONSTRAINT "orders_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_rels" ADD CONSTRAINT "orders_rels_transactions_fk" FOREIGN KEY ("transactions_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactions_lines_discounts" ADD CONSTRAINT "transactions_lines_discounts_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions_lines_discounts" ADD CONSTRAINT "transactions_lines_discounts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_pickup_location_id_locations_id_fk" FOREIGN KEY ("pickup_location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "issues_rels" ADD CONSTRAINT "issues_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "issues_rels" ADD CONSTRAINT "issues_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "issues_rels" ADD CONSTRAINT "issues_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "issues_rels" ADD CONSTRAINT "issues_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "issues_rels" ADD CONSTRAINT "issues_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscribers_subscriptions" ADD CONSTRAINT "subscribers_subscriptions_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscribers_subscriptions" ADD CONSTRAINT "subscribers_subscriptions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscribers" ADD CONSTRAINT "subscribers_account_id_users_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscribers_rels" ADD CONSTRAINT "subscribers_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscribers_rels" ADD CONSTRAINT "subscribers_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "suppressions_rels" ADD CONSTRAINT "suppressions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."suppressions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "suppressions_rels" ADD CONSTRAINT "suppressions_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_tags" ADD CONSTRAINT "search_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_locales" ADD CONSTRAINT "search_locales_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "search_locales" ADD CONSTRAINT "search_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_legal_documents_fk" FOREIGN KEY ("legal_documents_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_publication_entries_fk" FOREIGN KEY ("publication_entries_id") REFERENCES "public"."publication_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_folders_fk" FOREIGN KEY ("media_folders_id") REFERENCES "public"."media_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pending_email_links_fk" FOREIGN KEY ("pending_email_links_id") REFERENCES "public"."pending_email_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_documents_fk" FOREIGN KEY ("user_documents_id") REFERENCES "public"."user_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_journal_fk" FOREIGN KEY ("user_journal_id") REFERENCES "public"."user_journal"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_merge_requests_fk" FOREIGN KEY ("user_merge_requests_id") REFERENCES "public"."user_merge_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_notes_fk" FOREIGN KEY ("user_notes_id") REFERENCES "public"."user_notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sessions_fk" FOREIGN KEY ("sessions_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_accounts_fk" FOREIGN KEY ("accounts_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_verifications_fk" FOREIGN KEY ("verifications_id") REFERENCES "public"."verifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_passkeys_fk" FOREIGN KEY ("passkeys_id") REFERENCES "public"."passkeys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_two_factors_fk" FOREIGN KEY ("two_factors_id") REFERENCES "public"."two_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_rate_limits_fk" FOREIGN KEY ("rate_limits_id") REFERENCES "public"."rate_limits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_incoming_payments_fk" FOREIGN KEY ("incoming_payments_id") REFERENCES "public"."incoming_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payer_pairings_fk" FOREIGN KEY ("payer_pairings_id") REFERENCES "public"."payer_pairings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payment_reports_fk" FOREIGN KEY ("payment_reports_id") REFERENCES "public"."payment_reports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_legal_documents_fk" FOREIGN KEY ("legal_documents_id") REFERENCES "public"."legal_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_album_photos_fk" FOREIGN KEY ("album_photos_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_timeline_entries_fk" FOREIGN KEY ("timeline_entries_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_forms_fk" FOREIGN KEY ("forms_id") REFERENCES "public"."forms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_form_submissions_fk" FOREIGN KEY ("form_submissions_id") REFERENCES "public"."form_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_publication_entries_fk" FOREIGN KEY ("publication_entries_id") REFERENCES "public"."publication_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_series_fk" FOREIGN KEY ("series_id") REFERENCES "public"."series"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_publication_files_fk" FOREIGN KEY ("publication_files_id") REFERENCES "public"."publication_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_legal_entities_fk" FOREIGN KEY ("legal_entities_id") REFERENCES "public"."legal_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_activities_fk" FOREIGN KEY ("activities_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_donations_fk" FOREIGN KEY ("donations_id") REFERENCES "public"."donations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_recurring_donations_fk" FOREIGN KEY ("recurring_donations_id") REFERENCES "public"."recurring_donations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_registrations_fk" FOREIGN KEY ("registrations_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_waiver_snapshots_fk" FOREIGN KEY ("waiver_snapshots_id") REFERENCES "public"."waiver_snapshots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stay_types_fk" FOREIGN KEY ("stay_types_id") REFERENCES "public"."stay_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stay_rooms_fk" FOREIGN KEY ("stay_rooms_id") REFERENCES "public"."stay_rooms"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_schedules_fk" FOREIGN KEY ("schedules_id") REFERENCES "public"."schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reservations_fk" FOREIGN KEY ("reservations_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_collections_fk" FOREIGN KEY ("product_collections_id") REFERENCES "public"."product_collections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_coupons_fk" FOREIGN KEY ("coupons_id") REFERENCES "public"."coupons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variants_fk" FOREIGN KEY ("variants_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_carts_fk" FOREIGN KEY ("carts_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_transactions_fk" FOREIGN KEY ("transactions_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_issues_fk" FOREIGN KEY ("issues_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscribers_fk" FOREIGN KEY ("subscribers_id") REFERENCES "public"."subscribers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_suppressions_fk" FOREIGN KEY ("suppressions_id") REFERENCES "public"."suppressions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_search_fk" FOREIGN KEY ("search_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meta" ADD CONSTRAINT "meta_default_og_image_id_media_id_fk" FOREIGN KEY ("default_og_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meta_locales" ADD CONSTRAINT "meta_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."meta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meta_rels" ADD CONSTRAINT "meta_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."meta"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meta_rels" ADD CONSTRAINT "meta_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meta_v" ADD CONSTRAINT "_meta_v_version_default_og_image_id_media_id_fk" FOREIGN KEY ("version_default_og_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_meta_v_locales" ADD CONSTRAINT "_meta_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_meta_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meta_v_rels" ADD CONSTRAINT "_meta_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_meta_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meta_v_rels" ADD CONSTRAINT "_meta_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_methods_offered_for" ADD CONSTRAINT "payment_instructions_methods_offered_for_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payment_instructions_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_methods" ADD CONSTRAINT "payment_instructions_methods_qr_id_media_id_fk" FOREIGN KEY ("qr_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_instructions_methods" ADD CONSTRAINT "payment_instructions_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_methods_locales" ADD CONSTRAINT "payment_instructions_methods_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_giving_ways" ADD CONSTRAINT "payment_instructions_giving_ways_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_giving_ways_locales" ADD CONSTRAINT "payment_instructions_giving_ways_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions_giving_ways"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_paypal_links" ADD CONSTRAINT "payment_instructions_paypal_links_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_instructions_paypal_links" ADD CONSTRAINT "payment_instructions_paypal_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_locales" ADD CONSTRAINT "payment_instructions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_instructions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_rels" ADD CONSTRAINT "payment_instructions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payment_instructions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payment_instructions_rels" ADD CONSTRAINT "payment_instructions_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_methods_offered_for" ADD CONSTRAINT "_payment_instructions_v_version_methods_offered_for_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_payment_instructions_v_version_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_methods" ADD CONSTRAINT "_payment_instructions_v_version_methods_qr_id_media_id_fk" FOREIGN KEY ("qr_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_methods" ADD CONSTRAINT "_payment_instructions_v_version_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_methods_locales" ADD CONSTRAINT "_payment_instructions_v_version_methods_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v_version_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_giving_ways" ADD CONSTRAINT "_payment_instructions_v_version_giving_ways_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_version_giving_ways_locales" ADD CONSTRAINT "_payment_instructions_v_version_giving_ways_locales_paren_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v_version_giving_ways"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_paypal_links_v" ADD CONSTRAINT "_payment_instructions_paypal_links_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_paypal_links_v" ADD CONSTRAINT "_payment_instructions_paypal_links_v_location_id_lo_3ad240e6_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_locales" ADD CONSTRAINT "_payment_instructions_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_payment_instructions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_rels" ADD CONSTRAINT "_payment_instructions_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_payment_instructions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_payment_instructions_v_rels" ADD CONSTRAINT "_payment_instructions_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_panel_groups_items" ADD CONSTRAINT "header_nav_items_panel_groups_items_icon_media_id_media_id_fk" FOREIGN KEY ("icon_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_nav_items_panel_groups_items" ADD CONSTRAINT "header_nav_items_panel_groups_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_panel_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_panel_groups_items_locales" ADD CONSTRAINT "header_nav_items_panel_groups_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_panel_groups_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_panel_groups" ADD CONSTRAINT "header_nav_items_panel_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_panel_groups_locales" ADD CONSTRAINT "header_nav_items_panel_groups_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_panel_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_nav_promo" ADD CONSTRAINT "header_blocks_nav_promo_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_nav_promo" ADD CONSTRAINT "header_blocks_nav_promo_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_nav_promo_locales" ADD CONSTRAINT "header_blocks_nav_promo_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_blocks_nav_promo"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_listing_filters_posts_kind" ADD CONSTRAINT "header_blocks_listing_filters_posts_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."header_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_listing_filters_places_kind" ADD CONSTRAINT "header_blocks_listing_filters_places_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."header_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_listing_filters_facilities_kind" ADD CONSTRAINT "header_blocks_listing_filters_facilities_kind_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."header_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_pages_parent_id_pages_id_fk" FOREIGN KEY ("filters_pages_parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_posts_event_id_events_id_fk" FOREIGN KEY ("filters_posts_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_places_parent_id_places_id_fk" FOREIGN KEY ("filters_places_parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_albums_event_id_events_id_fk" FOREIGN KEY ("filters_albums_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_facilities_parent_id__543aa08b_fk" FOREIGN KEY ("filters_facilities_parent_id") REFERENCES "public"."facilities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_timeline_entries_plac_687d7baa_fk" FOREIGN KEY ("filters_timeline_entries_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing" ADD CONSTRAINT "header_blocks_listing_filters_album_photos_album_id_08509767_fk" FOREIGN KEY ("filters_album_photos_album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_blocks_listing_locales" ADD CONSTRAINT "header_blocks_listing_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_blocks_listing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items" ADD CONSTRAINT "header_nav_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_locales" ADD CONSTRAINT "header_nav_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_ctas" ADD CONSTRAINT "header_ctas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_ctas_locales" ADD CONSTRAINT "header_ctas_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_ctas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_notifications" ADD CONSTRAINT "header_notifications_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_notifications_locales" ADD CONSTRAINT "header_notifications_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_locales" ADD CONSTRAINT "header_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_locations_fk" FOREIGN KEY ("locations_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_biographies_fk" FOREIGN KEY ("biographies_id") REFERENCES "public"."biographies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_timeline_entries_fk" FOREIGN KEY ("timeline_entries_id") REFERENCES "public"."timeline_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_album_photos_fk" FOREIGN KEY ("album_photos_id") REFERENCES "public"."album_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_activities_fk" FOREIGN KEY ("activities_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_rels" ADD CONSTRAINT "header_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_content_columns" ADD CONSTRAINT "footer_content_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_content_columns_locales" ADD CONSTRAINT "footer_content_columns_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_content_columns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_navigation_groups_navigation_links" ADD CONSTRAINT "footer_navigation_groups_navigation_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_navigation_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_navigation_groups_navigation_links_locales" ADD CONSTRAINT "footer_navigation_groups_navigation_links_locales_parent__fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_navigation_groups_navigation_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_navigation_groups" ADD CONSTRAINT "footer_navigation_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_navigation_groups_locales" ADD CONSTRAINT "footer_navigation_groups_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_navigation_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_utility_links" ADD CONSTRAINT "footer_utility_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_utility_links_locales" ADD CONSTRAINT "footer_utility_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_utility_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_social_links" ADD CONSTRAINT "footer_social_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_social_links_locales" ADD CONSTRAINT "footer_social_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer_social_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_locales" ADD CONSTRAINT "footer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_albums_fk" FOREIGN KEY ("albums_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_publications_fk" FOREIGN KEY ("publications_id") REFERENCES "public"."publications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_volume_tiers" ADD CONSTRAINT "store_settings_volume_tiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_shipping_rates_countries" ADD CONSTRAINT "store_settings_shipping_rates_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."store_settings_shipping_rates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_shipping_rates_bands" ADD CONSTRAINT "store_settings_shipping_rates_bands_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings_shipping_rates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_shipping_rates" ADD CONSTRAINT "store_settings_shipping_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_shipping_rates_locales" ADD CONSTRAINT "store_settings_shipping_rates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings_shipping_rates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_tax_rates" ADD CONSTRAINT "store_settings_tax_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_rels" ADD CONSTRAINT "store_settings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_rels" ADD CONSTRAINT "store_settings_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_original_original_filename_idx" ON "media" USING btree ("original_filename");
  CREATE INDEX "media_variants_thumbnail_variants_thumbnail_filename_idx" ON "media" USING btree ("variants_thumbnail_filename");
  CREATE INDEX "media_variants_square_variants_square_filename_idx" ON "media" USING btree ("variants_square_filename");
  CREATE INDEX "media_variants_small_variants_small_filename_idx" ON "media" USING btree ("variants_small_filename");
  CREATE INDEX "media_variants_medium_variants_medium_filename_idx" ON "media" USING btree ("variants_medium_filename");
  CREATE INDEX "media_variants_large_variants_large_filename_idx" ON "media" USING btree ("variants_large_filename");
  CREATE INDEX "media_variants_xlarge_variants_xlarge_filename_idx" ON "media" USING btree ("variants_xlarge_filename");
  CREATE INDEX "media_variants_og_variants_og_filename_idx" ON "media" USING btree ("variants_og_filename");
  CREATE UNIQUE INDEX "media_locales_parent_id_locale_unique" ON "media_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "media_texts_order_parent" ON "media_texts" USING btree ("order","parent_id");
  CREATE INDEX "media_texts_locale_parent" ON "media_texts" USING btree ("locale","parent_id");
  CREATE INDEX "media_rels_order_idx" ON "media_rels" USING btree ("order");
  CREATE INDEX "media_rels_parent_idx" ON "media_rels" USING btree ("parent_id");
  CREATE INDEX "media_rels_path_idx" ON "media_rels" USING btree ("path");
  CREATE INDEX "media_rels_users_id_idx" ON "media_rels" USING btree ("users_id");
  CREATE INDEX "media_folders_folder_idx" ON "media_folders" USING btree ("folder_id");
  CREATE INDEX "media_folders_updated_at_idx" ON "media_folders" USING btree ("updated_at");
  CREATE INDEX "media_folders_created_at_idx" ON "media_folders" USING btree ("created_at");
  CREATE INDEX "media_folders_rels_order_idx" ON "media_folders_rels" USING btree ("order");
  CREATE INDEX "media_folders_rels_parent_idx" ON "media_folders_rels" USING btree ("parent_id");
  CREATE INDEX "media_folders_rels_path_idx" ON "media_folders_rels" USING btree ("path");
  CREATE INDEX "media_folders_rels_users_id_idx" ON "media_folders_rels" USING btree ("users_id");
  CREATE INDEX "users_grants_order_idx" ON "users_grants" USING btree ("_order");
  CREATE INDEX "users_grants_parent_id_idx" ON "users_grants" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_grants_parent_uuid_idx" ON "users_grants" USING btree ("_parent_id","_uuid");
  CREATE INDEX "users_grants_role_idx" ON "users_grants" USING btree ("role");
  CREATE INDEX "users_grants_granted_by_idx" ON "users_grants" USING btree ("granted_by_id");
  CREATE INDEX "users_relationships_order_idx" ON "users_relationships" USING btree ("_order");
  CREATE INDEX "users_relationships_parent_id_idx" ON "users_relationships" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_relationships_parent_uuid_idx" ON "users_relationships" USING btree ("_parent_id","_uuid");
  CREATE INDEX "users_relationships_related_user_idx" ON "users_relationships" USING btree ("related_user_id");
  CREATE INDEX "users_relationship_invitations_order_idx" ON "users_relationship_invitations" USING btree ("_order");
  CREATE INDEX "users_relationship_invitations_parent_id_idx" ON "users_relationship_invitations" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_relationship_invitations_parent_uuid_idx" ON "users_relationship_invitations" USING btree ("_parent_id","_uuid");
  CREATE INDEX "users_relationship_invitations_token_hash_idx" ON "users_relationship_invitations" USING btree ("token_hash");
  CREATE INDEX "users_emails_order_idx" ON "users_emails" USING btree ("_order");
  CREATE INDEX "users_emails_parent_id_idx" ON "users_emails" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_emails_parent_uuid_idx" ON "users_emails" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "users_emails_address_idx" ON "users_emails" USING btree ("address");
  CREATE INDEX "users_emails_revert_token_hash_idx" ON "users_emails" USING btree ("revert_token_hash");
  CREATE INDEX "users_addresses_order_idx" ON "users_addresses" USING btree ("_order");
  CREATE INDEX "users_addresses_parent_id_idx" ON "users_addresses" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_addresses_parent_uuid_idx" ON "users_addresses" USING btree ("_parent_id","_uuid");
  CREATE INDEX "users_phones_order_idx" ON "users_phones" USING btree ("_order");
  CREATE INDEX "users_phones_parent_id_idx" ON "users_phones" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_phones_parent_uuid_idx" ON "users_phones" USING btree ("_parent_id","_uuid");
  CREATE INDEX "users_phones_number_idx" ON "users_phones" USING btree ("number");
  CREATE INDEX "users_public_id_idx" ON "users" USING btree ("public_id");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "users_two_factor_reset_token_hash_idx" ON "users" USING btree ("two_factor_reset_token_hash");
  CREATE UNIQUE INDEX "users_phone_number_idx" ON "users" USING btree ("phone_number");
  CREATE INDEX "users_deletion_token_hash_idx" ON "users" USING btree ("deletion_token_hash");
  CREATE UNIQUE INDEX "users_stripe_customer_id_idx" ON "users" USING btree ("stripe_customer_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE INDEX "users_deleted_at_idx" ON "users" USING btree ("deleted_at");
  CREATE INDEX "users_rels_order_idx" ON "users_rels" USING btree ("order");
  CREATE INDEX "users_rels_parent_idx" ON "users_rels" USING btree ("parent_id");
  CREATE INDEX "users_rels_path_idx" ON "users_rels" USING btree ("path");
  CREATE INDEX "users_rels_locations_id_idx" ON "users_rels" USING btree ("locations_id");
  CREATE INDEX "users_rels_users_id_idx" ON "users_rels" USING btree ("users_id");
  CREATE INDEX "pending_email_links_address_idx" ON "pending_email_links" USING btree ("address");
  CREATE INDEX "pending_email_links_owner_idx" ON "pending_email_links" USING btree ("owner_id");
  CREATE UNIQUE INDEX "pending_email_links_token_hash_idx" ON "pending_email_links" USING btree ("token_hash");
  CREATE INDEX "pending_email_links_updated_at_idx" ON "pending_email_links" USING btree ("updated_at");
  CREATE INDEX "pending_email_links_created_at_idx" ON "pending_email_links" USING btree ("created_at");
  CREATE INDEX "user_documents_owner_idx" ON "user_documents" USING btree ("owner_id");
  CREATE INDEX "user_documents_updated_at_idx" ON "user_documents" USING btree ("updated_at");
  CREATE INDEX "user_documents_created_at_idx" ON "user_documents" USING btree ("created_at");
  CREATE UNIQUE INDEX "user_documents_filename_idx" ON "user_documents" USING btree ("filename");
  CREATE INDEX "user_documents_original_original_filename_idx" ON "user_documents" USING btree ("original_filename");
  CREATE INDEX "user_documents_rels_order_idx" ON "user_documents_rels" USING btree ("order");
  CREATE INDEX "user_documents_rels_parent_idx" ON "user_documents_rels" USING btree ("parent_id");
  CREATE INDEX "user_documents_rels_path_idx" ON "user_documents_rels" USING btree ("path");
  CREATE INDEX "user_documents_rels_users_id_idx" ON "user_documents_rels" USING btree ("users_id");
  CREATE INDEX "user_journal_user_idx" ON "user_journal" USING btree ("user_id");
  CREATE INDEX "user_journal_updated_at_idx" ON "user_journal" USING btree ("updated_at");
  CREATE INDEX "user_journal_created_at_idx" ON "user_journal" USING btree ("created_at");
  CREATE INDEX "user_journal_rels_order_idx" ON "user_journal_rels" USING btree ("order");
  CREATE INDEX "user_journal_rels_parent_idx" ON "user_journal_rels" USING btree ("parent_id");
  CREATE INDEX "user_journal_rels_path_idx" ON "user_journal_rels" USING btree ("path");
  CREATE INDEX "user_journal_rels_users_id_idx" ON "user_journal_rels" USING btree ("users_id");
  CREATE INDEX "user_merge_requests_survivor_idx" ON "user_merge_requests" USING btree ("survivor_id");
  CREATE INDEX "user_merge_requests_loser_idx" ON "user_merge_requests" USING btree ("loser_id");
  CREATE INDEX "user_merge_requests_updated_at_idx" ON "user_merge_requests" USING btree ("updated_at");
  CREATE INDEX "user_merge_requests_created_at_idx" ON "user_merge_requests" USING btree ("created_at");
  CREATE INDEX "user_merge_requests_rels_order_idx" ON "user_merge_requests_rels" USING btree ("order");
  CREATE INDEX "user_merge_requests_rels_parent_idx" ON "user_merge_requests_rels" USING btree ("parent_id");
  CREATE INDEX "user_merge_requests_rels_path_idx" ON "user_merge_requests_rels" USING btree ("path");
  CREATE INDEX "user_merge_requests_rels_users_id_idx" ON "user_merge_requests_rels" USING btree ("users_id");
  CREATE INDEX "user_notes_user_idx" ON "user_notes" USING btree ("user_id");
  CREATE INDEX "user_notes_updated_at_idx" ON "user_notes" USING btree ("updated_at");
  CREATE INDEX "user_notes_created_at_idx" ON "user_notes" USING btree ("created_at");
  CREATE INDEX "user_notes_rels_order_idx" ON "user_notes_rels" USING btree ("order");
  CREATE INDEX "user_notes_rels_parent_idx" ON "user_notes_rels" USING btree ("parent_id");
  CREATE INDEX "user_notes_rels_path_idx" ON "user_notes_rels" USING btree ("path");
  CREATE INDEX "user_notes_rels_users_id_idx" ON "user_notes_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "sessions_token_idx" ON "sessions" USING btree ("token");
  CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");
  CREATE INDEX "sessions_updated_at_idx" ON "sessions" USING btree ("updated_at");
  CREATE INDEX "sessions_created_at_idx" ON "sessions" USING btree ("created_at");
  CREATE INDEX "accounts_user_idx" ON "accounts" USING btree ("user_id");
  CREATE INDEX "accounts_updated_at_idx" ON "accounts" USING btree ("updated_at");
  CREATE INDEX "accounts_created_at_idx" ON "accounts" USING btree ("created_at");
  CREATE UNIQUE INDEX "providerId_accountId_idx" ON "accounts" USING btree ("provider_id","account_id");
  CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");
  CREATE INDEX "verifications_updated_at_idx" ON "verifications" USING btree ("updated_at");
  CREATE INDEX "verifications_created_at_idx" ON "verifications" USING btree ("created_at");
  CREATE INDEX "passkeys_user_idx" ON "passkeys" USING btree ("user_id");
  CREATE UNIQUE INDEX "passkeys_credential_i_d_idx" ON "passkeys" USING btree ("credential_i_d");
  CREATE INDEX "passkeys_updated_at_idx" ON "passkeys" USING btree ("updated_at");
  CREATE INDEX "passkeys_created_at_idx" ON "passkeys" USING btree ("created_at");
  CREATE INDEX "two_factors_user_idx" ON "two_factors" USING btree ("user_id");
  CREATE INDEX "two_factors_updated_at_idx" ON "two_factors" USING btree ("updated_at");
  CREATE INDEX "two_factors_created_at_idx" ON "two_factors" USING btree ("created_at");
  CREATE UNIQUE INDEX "rate_limits_key_idx" ON "rate_limits" USING btree ("key");
  CREATE INDEX "rate_limits_updated_at_idx" ON "rate_limits" USING btree ("updated_at");
  CREATE INDEX "rate_limits_created_at_idx" ON "rate_limits" USING btree ("created_at");
  CREATE INDEX "incoming_payments_reverses_order_idx" ON "incoming_payments_reverses" USING btree ("_order");
  CREATE INDEX "incoming_payments_reverses_parent_id_idx" ON "incoming_payments_reverses" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "incoming_payments_reverses_parent_uuid_idx" ON "incoming_payments_reverses" USING btree ("_parent_id","_uuid");
  CREATE INDEX "incoming_payments_reverses_collection_idx" ON "incoming_payments_reverses" USING btree ("collection");
  CREATE INDEX "incoming_payments_reverses_doc_idx" ON "incoming_payments_reverses" USING btree ("doc");
  CREATE INDEX "incoming_payments_allocations_order_idx" ON "incoming_payments_allocations" USING btree ("_order");
  CREATE INDEX "incoming_payments_allocations_parent_id_idx" ON "incoming_payments_allocations" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "incoming_payments_allocations_parent_uuid_idx" ON "incoming_payments_allocations" USING btree ("_parent_id","_uuid");
  CREATE INDEX "incoming_payments_allocations_collection_idx" ON "incoming_payments_allocations" USING btree ("collection");
  CREATE INDEX "incoming_payments_allocations_doc_idx" ON "incoming_payments_allocations" USING btree ("doc");
  CREATE INDEX "incoming_payments_allocations_entry_idx" ON "incoming_payments_allocations" USING btree ("entry");
  CREATE INDEX "incoming_payments_kind_idx" ON "incoming_payments" USING btree ("kind");
  CREATE INDEX "incoming_payments_status_idx" ON "incoming_payments" USING btree ("status");
  CREATE INDEX "incoming_payments_received_at_idx" ON "incoming_payments" USING btree ("received_at");
  CREATE INDEX "incoming_payments_payer_payer_identity_idx" ON "incoming_payments" USING btree ("payer_identity");
  CREATE INDEX "incoming_payments_reference_key_idx" ON "incoming_payments" USING btree ("reference_key");
  CREATE INDEX "incoming_payments_allocated_by_idx" ON "incoming_payments" USING btree ("allocated_by_id");
  CREATE INDEX "incoming_payments_source_idx" ON "incoming_payments" USING btree ("source");
  CREATE INDEX "incoming_payments_updated_at_idx" ON "incoming_payments" USING btree ("updated_at");
  CREATE INDEX "incoming_payments_created_at_idx" ON "incoming_payments" USING btree ("created_at");
  CREATE UNIQUE INDEX "source_sourceKey_idx" ON "incoming_payments" USING btree ("source","source_key");
  CREATE INDEX "incoming_payments_rels_order_idx" ON "incoming_payments_rels" USING btree ("order");
  CREATE INDEX "incoming_payments_rels_parent_idx" ON "incoming_payments_rels" USING btree ("parent_id");
  CREATE INDEX "incoming_payments_rels_path_idx" ON "incoming_payments_rels" USING btree ("path");
  CREATE INDEX "incoming_payments_rels_users_id_idx" ON "incoming_payments_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "payer_pairings_identity_idx" ON "payer_pairings" USING btree ("identity");
  CREATE INDEX "payer_pairings_member_idx" ON "payer_pairings" USING btree ("member_id");
  CREATE INDEX "payer_pairings_confirmed_by_idx" ON "payer_pairings" USING btree ("confirmed_by_id");
  CREATE INDEX "payer_pairings_updated_at_idx" ON "payer_pairings" USING btree ("updated_at");
  CREATE INDEX "payer_pairings_created_at_idx" ON "payer_pairings" USING btree ("created_at");
  CREATE INDEX "payer_pairings_rels_order_idx" ON "payer_pairings_rels" USING btree ("order");
  CREATE INDEX "payer_pairings_rels_parent_idx" ON "payer_pairings_rels" USING btree ("parent_id");
  CREATE INDEX "payer_pairings_rels_path_idx" ON "payer_pairings_rels" USING btree ("path");
  CREATE INDEX "payer_pairings_rels_users_id_idx" ON "payer_pairings_rels" USING btree ("users_id");
  CREATE INDEX "payment_reports_status_idx" ON "payment_reports" USING btree ("status");
  CREATE INDEX "payment_reports_target_idx" ON "payment_reports" USING btree ("target");
  CREATE INDEX "payment_reports_doc_idx" ON "payment_reports" USING btree ("doc");
  CREATE INDEX "payment_reports_member_idx" ON "payment_reports" USING btree ("member_id");
  CREATE INDEX "payment_reports_reference_key_idx" ON "payment_reports" USING btree ("reference_key");
  CREATE UNIQUE INDEX "payment_reports_claim_key_idx" ON "payment_reports" USING btree ("claim_key");
  CREATE INDEX "payment_reports_incoming_payment_idx" ON "payment_reports" USING btree ("incoming_payment_id");
  CREATE INDEX "payment_reports_not_found_at_idx" ON "payment_reports" USING btree ("not_found_at");
  CREATE INDEX "payment_reports_resolved_by_idx" ON "payment_reports" USING btree ("resolved_by_id");
  CREATE INDEX "payment_reports_updated_at_idx" ON "payment_reports" USING btree ("updated_at");
  CREATE INDEX "payment_reports_created_at_idx" ON "payment_reports" USING btree ("created_at");
  CREATE INDEX "payment_reports_rels_order_idx" ON "payment_reports_rels" USING btree ("order");
  CREATE INDEX "payment_reports_rels_parent_idx" ON "payment_reports_rels" USING btree ("parent_id");
  CREATE INDEX "payment_reports_rels_path_idx" ON "payment_reports_rels" USING btree ("path");
  CREATE INDEX "payment_reports_rels_users_id_idx" ON "payment_reports_rels" USING btree ("users_id");
  CREATE INDEX "pages_hero_links_order_idx" ON "pages_hero_links" USING btree ("_order");
  CREATE INDEX "pages_hero_links_parent_id_idx" ON "pages_hero_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_hero_links_parent_uuid_idx" ON "pages_hero_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "pages_hero_links_locales_parent_id_locale_unique" ON "pages_hero_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_cta_links_order_idx" ON "pages_blocks_cta_links" USING btree ("_order");
  CREATE INDEX "pages_blocks_cta_links_parent_id_idx" ON "pages_blocks_cta_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_cta_links_parent_uuid_idx" ON "pages_blocks_cta_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "pages_blocks_cta_links_locales_parent_id_locale_unique" ON "pages_blocks_cta_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_cta_order_idx" ON "pages_blocks_cta" USING btree ("_order");
  CREATE INDEX "pages_blocks_cta_parent_id_idx" ON "pages_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cta_path_idx" ON "pages_blocks_cta" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_cta_locales_parent_id_locale_unique" ON "pages_blocks_cta_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_content_columns_order_idx" ON "pages_blocks_content_columns" USING btree ("_order");
  CREATE INDEX "pages_blocks_content_columns_parent_id_idx" ON "pages_blocks_content_columns" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_content_columns_parent_uuid_idx" ON "pages_blocks_content_columns" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "pages_blocks_content_columns_locales_parent_id_locale_unique" ON "pages_blocks_content_columns_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_content_order_idx" ON "pages_blocks_content" USING btree ("_order");
  CREATE INDEX "pages_blocks_content_parent_id_idx" ON "pages_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_content_path_idx" ON "pages_blocks_content" USING btree ("_path");
  CREATE INDEX "pages_blocks_media_block_order_idx" ON "pages_blocks_media_block" USING btree ("_order");
  CREATE INDEX "pages_blocks_media_block_parent_id_idx" ON "pages_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_media_block_path_idx" ON "pages_blocks_media_block" USING btree ("_path");
  CREATE INDEX "pages_blocks_media_block_media_idx" ON "pages_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "pages_blocks_quote_order_idx" ON "pages_blocks_quote" USING btree ("_order");
  CREATE INDEX "pages_blocks_quote_parent_id_idx" ON "pages_blocks_quote" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_quote_path_idx" ON "pages_blocks_quote" USING btree ("_path");
  CREATE INDEX "pages_blocks_quote_quote_idx" ON "pages_blocks_quote" USING btree ("quote_id");
  CREATE INDEX "pages_blocks_quote_source_idx" ON "pages_blocks_quote" USING btree ("source_id");
  CREATE UNIQUE INDEX "pages_blocks_quote_locales_parent_id_locale_unique" ON "pages_blocks_quote_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_person_facts_order_idx" ON "pages_blocks_person_facts" USING btree ("_order");
  CREATE INDEX "pages_blocks_person_facts_parent_id_idx" ON "pages_blocks_person_facts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_person_facts_path_idx" ON "pages_blocks_person_facts" USING btree ("_path");
  CREATE INDEX "pages_blocks_person_facts_biography_idx" ON "pages_blocks_person_facts" USING btree ("biography_id");
  CREATE INDEX "pages_blocks_gallery_pictures_order_idx" ON "pages_blocks_gallery_pictures" USING btree ("_order");
  CREATE INDEX "pages_blocks_gallery_pictures_parent_id_idx" ON "pages_blocks_gallery_pictures" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_gallery_pictures_parent_uuid_idx" ON "pages_blocks_gallery_pictures" USING btree ("_parent_id","_uuid");
  CREATE INDEX "pages_blocks_gallery_pictures_image_idx" ON "pages_blocks_gallery_pictures" USING btree ("image_id");
  CREATE UNIQUE INDEX "pages_blocks_gallery_pictures_locales_parent_id_locale_uniqu" ON "pages_blocks_gallery_pictures_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_gallery_order_idx" ON "pages_blocks_gallery" USING btree ("_order");
  CREATE INDEX "pages_blocks_gallery_parent_id_idx" ON "pages_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_gallery_path_idx" ON "pages_blocks_gallery" USING btree ("_path");
  CREATE INDEX "pages_blocks_video_embed_order_idx" ON "pages_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "pages_blocks_video_embed_parent_id_idx" ON "pages_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_video_embed_path_idx" ON "pages_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "pages_blocks_video_embed_poster_idx" ON "pages_blocks_video_embed" USING btree ("poster_id");
  CREATE UNIQUE INDEX "pages_blocks_video_embed_locales_parent_id_locale_unique" ON "pages_blocks_video_embed_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_documents_items_order_idx" ON "pages_blocks_documents_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_documents_items_parent_id_idx" ON "pages_blocks_documents_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_documents_items_parent_uuid_idx" ON "pages_blocks_documents_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "pages_blocks_documents_items_file_idx" ON "pages_blocks_documents_items" USING btree ("file_id");
  CREATE UNIQUE INDEX "pages_blocks_documents_items_locales_parent_id_locale_unique" ON "pages_blocks_documents_items_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_documents_order_idx" ON "pages_blocks_documents" USING btree ("_order");
  CREATE INDEX "pages_blocks_documents_parent_id_idx" ON "pages_blocks_documents" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_documents_path_idx" ON "pages_blocks_documents" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_documents_locales_parent_id_locale_unique" ON "pages_blocks_documents_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_form_block_order_idx" ON "pages_blocks_form_block" USING btree ("_order");
  CREATE INDEX "pages_blocks_form_block_parent_id_idx" ON "pages_blocks_form_block" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_form_block_path_idx" ON "pages_blocks_form_block" USING btree ("_path");
  CREATE INDEX "pages_blocks_form_block_form_idx" ON "pages_blocks_form_block" USING btree ("form_id");
  CREATE UNIQUE INDEX "pages_blocks_form_block_locales_parent_id_locale_unique" ON "pages_blocks_form_block_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_listing_filters_posts_kind_order_idx" ON "pages_blocks_listing_filters_posts_kind" USING btree ("order");
  CREATE INDEX "pages_blocks_listing_filters_posts_kind_parent_idx" ON "pages_blocks_listing_filters_posts_kind" USING btree ("parent_id");
  CREATE INDEX "pages_blocks_listing_filters_places_kind_order_idx" ON "pages_blocks_listing_filters_places_kind" USING btree ("order");
  CREATE INDEX "pages_blocks_listing_filters_places_kind_parent_idx" ON "pages_blocks_listing_filters_places_kind" USING btree ("parent_id");
  CREATE INDEX "pages_blocks_listing_filters_facilities_kind_order_idx" ON "pages_blocks_listing_filters_facilities_kind" USING btree ("order");
  CREATE INDEX "pages_blocks_listing_filters_facilities_kind_parent_idx" ON "pages_blocks_listing_filters_facilities_kind" USING btree ("parent_id");
  CREATE INDEX "pages_blocks_listing_order_idx" ON "pages_blocks_listing" USING btree ("_order");
  CREATE INDEX "pages_blocks_listing_parent_id_idx" ON "pages_blocks_listing" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_listing_path_idx" ON "pages_blocks_listing" USING btree ("_path");
  CREATE INDEX "pages_blocks_listing_filters_pages_filters_pages_parent_idx" ON "pages_blocks_listing" USING btree ("filters_pages_parent_id");
  CREATE INDEX "pages_blocks_listing_filters_posts_filters_posts_event_idx" ON "pages_blocks_listing" USING btree ("filters_posts_event_id");
  CREATE INDEX "pages_blocks_listing_filters_places_filters_places_paren_idx" ON "pages_blocks_listing" USING btree ("filters_places_parent_id");
  CREATE INDEX "pages_blocks_listing_filters_facilities_filters_faciliti_idx" ON "pages_blocks_listing" USING btree ("filters_facilities_parent_id");
  CREATE INDEX "pages_blocks_listing_filters_timeline_entries_filters_ti_idx" ON "pages_blocks_listing" USING btree ("filters_timeline_entries_place_id");
  CREATE INDEX "pages_blocks_listing_filters_albums_filters_albums_event_idx" ON "pages_blocks_listing" USING btree ("filters_albums_event_id");
  CREATE INDEX "pages_blocks_listing_filters_album_photos_filters_album__idx" ON "pages_blocks_listing" USING btree ("filters_album_photos_album_id");
  CREATE UNIQUE INDEX "pages_blocks_listing_locales_parent_id_locale_unique" ON "pages_blocks_listing_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_blocks_location_header_order_idx" ON "pages_blocks_location_header" USING btree ("_order");
  CREATE INDEX "pages_blocks_location_header_parent_id_idx" ON "pages_blocks_location_header" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_location_header_path_idx" ON "pages_blocks_location_header" USING btree ("_path");
  CREATE INDEX "pages_blocks_location_header_location_idx" ON "pages_blocks_location_header" USING btree ("location_id");
  CREATE INDEX "pages__order_idx" ON "pages" USING btree ("_order");
  CREATE INDEX "pages_parent_idx" ON "pages" USING btree ("parent_id");
  CREATE INDEX "pages_hero_hero_media_idx" ON "pages" USING btree ("hero_media_id");
  CREATE INDEX "pages_hero_hero_poster_image_idx" ON "pages" USING btree ("hero_poster_image_id");
  CREATE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE UNIQUE INDEX "pages_path_idx" ON "pages" USING btree ("path");
  CREATE INDEX "pages_location_idx" ON "pages" USING btree ("location_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages_meta_meta_image_idx" ON "pages_locales" USING btree ("meta_image_id","_locale");
  CREATE INDEX "pages__status_idx" ON "pages_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "pages_locales_parent_id_locale_unique" ON "pages_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_pages_id_idx" ON "pages_rels" USING btree ("pages_id");
  CREATE INDEX "pages_rels_posts_id_idx" ON "pages_rels" USING btree ("posts_id");
  CREATE INDEX "pages_rels_albums_id_idx" ON "pages_rels" USING btree ("albums_id");
  CREATE INDEX "pages_rels_publications_id_idx" ON "pages_rels" USING btree ("publications_id");
  CREATE INDEX "pages_rels_events_id_idx" ON "pages_rels" USING btree ("events_id");
  CREATE INDEX "pages_rels_locations_id_idx" ON "pages_rels" USING btree ("locations_id");
  CREATE INDEX "pages_rels_tags_id_idx" ON "pages_rels" USING btree ("tags_id");
  CREATE INDEX "pages_rels_biographies_id_idx" ON "pages_rels" USING btree ("biographies_id");
  CREATE INDEX "pages_rels_places_id_idx" ON "pages_rels" USING btree ("places_id");
  CREATE INDEX "pages_rels_facilities_id_idx" ON "pages_rels" USING btree ("facilities_id");
  CREATE INDEX "pages_rels_timeline_entries_id_idx" ON "pages_rels" USING btree ("timeline_entries_id");
  CREATE INDEX "pages_rels_quotes_id_idx" ON "pages_rels" USING btree ("quotes_id");
  CREATE INDEX "pages_rels_album_photos_id_idx" ON "pages_rels" USING btree ("album_photos_id");
  CREATE INDEX "pages_rels_activities_id_idx" ON "pages_rels" USING btree ("activities_id");
  CREATE INDEX "pages_rels_users_id_idx" ON "pages_rels" USING btree ("users_id");
  CREATE INDEX "_pages_v_version_hero_links_order_idx" ON "_pages_v_version_hero_links" USING btree ("_order");
  CREATE INDEX "_pages_v_version_hero_links_parent_id_idx" ON "_pages_v_version_hero_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_version_hero_links_locales_parent_id_locale_unique" ON "_pages_v_version_hero_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_cta_links_order_idx" ON "_pages_v_blocks_cta_links" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cta_links_parent_id_idx" ON "_pages_v_blocks_cta_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_cta_links_locales_parent_id_locale_unique" ON "_pages_v_blocks_cta_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_cta_order_idx" ON "_pages_v_blocks_cta" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cta_parent_id_idx" ON "_pages_v_blocks_cta" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cta_path_idx" ON "_pages_v_blocks_cta" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_cta_locales_parent_id_locale_unique" ON "_pages_v_blocks_cta_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_content_columns_order_idx" ON "_pages_v_blocks_content_columns" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_content_columns_parent_id_idx" ON "_pages_v_blocks_content_columns" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_content_columns_locales_parent_id_locale_uni" ON "_pages_v_blocks_content_columns_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_content_order_idx" ON "_pages_v_blocks_content" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_content_parent_id_idx" ON "_pages_v_blocks_content" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_content_path_idx" ON "_pages_v_blocks_content" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_media_block_order_idx" ON "_pages_v_blocks_media_block" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_media_block_parent_id_idx" ON "_pages_v_blocks_media_block" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_media_block_path_idx" ON "_pages_v_blocks_media_block" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_media_block_media_idx" ON "_pages_v_blocks_media_block" USING btree ("media_id");
  CREATE INDEX "_pages_v_blocks_quote_order_idx" ON "_pages_v_blocks_quote" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_quote_parent_id_idx" ON "_pages_v_blocks_quote" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_quote_path_idx" ON "_pages_v_blocks_quote" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_quote_quote_idx" ON "_pages_v_blocks_quote" USING btree ("quote_id");
  CREATE INDEX "_pages_v_blocks_quote_source_idx" ON "_pages_v_blocks_quote" USING btree ("source_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_quote_locales_parent_id_locale_unique" ON "_pages_v_blocks_quote_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_person_facts_order_idx" ON "_pages_v_blocks_person_facts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_person_facts_parent_id_idx" ON "_pages_v_blocks_person_facts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_person_facts_path_idx" ON "_pages_v_blocks_person_facts" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_person_facts_biography_idx" ON "_pages_v_blocks_person_facts" USING btree ("biography_id");
  CREATE INDEX "_pages_v_blocks_gallery_pictures_order_idx" ON "_pages_v_blocks_gallery_pictures" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_gallery_pictures_parent_id_idx" ON "_pages_v_blocks_gallery_pictures" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_gallery_pictures_image_idx" ON "_pages_v_blocks_gallery_pictures" USING btree ("image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_gallery_pictures_locales_parent_id_locale_un" ON "_pages_v_blocks_gallery_pictures_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_gallery_order_idx" ON "_pages_v_blocks_gallery" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_gallery_parent_id_idx" ON "_pages_v_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_gallery_path_idx" ON "_pages_v_blocks_gallery" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_video_embed_order_idx" ON "_pages_v_blocks_video_embed" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_video_embed_parent_id_idx" ON "_pages_v_blocks_video_embed" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_video_embed_path_idx" ON "_pages_v_blocks_video_embed" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_video_embed_poster_idx" ON "_pages_v_blocks_video_embed" USING btree ("poster_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_video_embed_locales_parent_id_locale_unique" ON "_pages_v_blocks_video_embed_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_documents_items_order_idx" ON "_pages_v_blocks_documents_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_documents_items_parent_id_idx" ON "_pages_v_blocks_documents_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_documents_items_file_idx" ON "_pages_v_blocks_documents_items" USING btree ("file_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_documents_items_locales_parent_id_locale_uni" ON "_pages_v_blocks_documents_items_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_documents_order_idx" ON "_pages_v_blocks_documents" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_documents_parent_id_idx" ON "_pages_v_blocks_documents" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_documents_path_idx" ON "_pages_v_blocks_documents" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_documents_locales_parent_id_locale_unique" ON "_pages_v_blocks_documents_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_form_block_order_idx" ON "_pages_v_blocks_form_block" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_form_block_parent_id_idx" ON "_pages_v_blocks_form_block" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_form_block_path_idx" ON "_pages_v_blocks_form_block" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_form_block_form_idx" ON "_pages_v_blocks_form_block" USING btree ("form_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_form_block_locales_parent_id_locale_unique" ON "_pages_v_blocks_form_block_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_listing_filters_posts_kind_order_idx" ON "_pages_v_blocks_listing_filters_posts_kind" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_listing_filters_posts_kind_parent_idx" ON "_pages_v_blocks_listing_filters_posts_kind" USING btree ("parent_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_places_kind_order_idx" ON "_pages_v_blocks_listing_filters_places_kind" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_listing_filters_places_kind_parent_idx" ON "_pages_v_blocks_listing_filters_places_kind" USING btree ("parent_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_facilities_kind_order_idx" ON "_pages_v_blocks_listing_filters_facilities_kind" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_listing_filters_facilities_kind_parent_idx" ON "_pages_v_blocks_listing_filters_facilities_kind" USING btree ("parent_id");
  CREATE INDEX "_pages_v_blocks_listing_order_idx" ON "_pages_v_blocks_listing" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_listing_parent_id_idx" ON "_pages_v_blocks_listing" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_listing_path_idx" ON "_pages_v_blocks_listing" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_listing_filters_pages_filters_pages_pare_idx" ON "_pages_v_blocks_listing" USING btree ("filters_pages_parent_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_posts_filters_posts_even_idx" ON "_pages_v_blocks_listing" USING btree ("filters_posts_event_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_places_filters_places_pa_idx" ON "_pages_v_blocks_listing" USING btree ("filters_places_parent_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_facilities_filters_facil_idx" ON "_pages_v_blocks_listing" USING btree ("filters_facilities_parent_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_timeline_entries_filters_idx" ON "_pages_v_blocks_listing" USING btree ("filters_timeline_entries_place_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_albums_filters_albums_ev_idx" ON "_pages_v_blocks_listing" USING btree ("filters_albums_event_id");
  CREATE INDEX "_pages_v_blocks_listing_filters_album_photos_filters_alb_idx" ON "_pages_v_blocks_listing" USING btree ("filters_album_photos_album_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_listing_locales_parent_id_locale_unique" ON "_pages_v_blocks_listing_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_blocks_location_header_order_idx" ON "_pages_v_blocks_location_header" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_location_header_parent_id_idx" ON "_pages_v_blocks_location_header" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_location_header_path_idx" ON "_pages_v_blocks_location_header" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_location_header_location_idx" ON "_pages_v_blocks_location_header" USING btree ("location_id");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version__order_idx" ON "_pages_v" USING btree ("version__order");
  CREATE INDEX "_pages_v_version_version_parent_idx" ON "_pages_v" USING btree ("version_parent_id");
  CREATE INDEX "_pages_v_version_hero_version_hero_media_idx" ON "_pages_v" USING btree ("version_hero_media_id");
  CREATE INDEX "_pages_v_version_hero_version_hero_poster_image_idx" ON "_pages_v" USING btree ("version_hero_poster_image_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_version_path_idx" ON "_pages_v" USING btree ("version_path");
  CREATE INDEX "_pages_v_version_version_location_idx" ON "_pages_v" USING btree ("version_location_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_published_locale_idx" ON "_pages_v" USING btree ("published_locale");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_autosave_idx" ON "_pages_v" USING btree ("autosave");
  CREATE INDEX "_pages_v_version_meta_version_meta_image_idx" ON "_pages_v_locales" USING btree ("version_meta_image_id","_locale");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_pages_v_locales_parent_id_locale_unique" ON "_pages_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_pages_id_idx" ON "_pages_v_rels" USING btree ("pages_id");
  CREATE INDEX "_pages_v_rels_posts_id_idx" ON "_pages_v_rels" USING btree ("posts_id");
  CREATE INDEX "_pages_v_rels_albums_id_idx" ON "_pages_v_rels" USING btree ("albums_id");
  CREATE INDEX "_pages_v_rels_publications_id_idx" ON "_pages_v_rels" USING btree ("publications_id");
  CREATE INDEX "_pages_v_rels_events_id_idx" ON "_pages_v_rels" USING btree ("events_id");
  CREATE INDEX "_pages_v_rels_locations_id_idx" ON "_pages_v_rels" USING btree ("locations_id");
  CREATE INDEX "_pages_v_rels_tags_id_idx" ON "_pages_v_rels" USING btree ("tags_id");
  CREATE INDEX "_pages_v_rels_biographies_id_idx" ON "_pages_v_rels" USING btree ("biographies_id");
  CREATE INDEX "_pages_v_rels_places_id_idx" ON "_pages_v_rels" USING btree ("places_id");
  CREATE INDEX "_pages_v_rels_facilities_id_idx" ON "_pages_v_rels" USING btree ("facilities_id");
  CREATE INDEX "_pages_v_rels_timeline_entries_id_idx" ON "_pages_v_rels" USING btree ("timeline_entries_id");
  CREATE INDEX "_pages_v_rels_quotes_id_idx" ON "_pages_v_rels" USING btree ("quotes_id");
  CREATE INDEX "_pages_v_rels_album_photos_id_idx" ON "_pages_v_rels" USING btree ("album_photos_id");
  CREATE INDEX "_pages_v_rels_activities_id_idx" ON "_pages_v_rels" USING btree ("activities_id");
  CREATE INDEX "_pages_v_rels_users_id_idx" ON "_pages_v_rels" USING btree ("users_id");
  CREATE INDEX "posts_printed_byline_order_idx" ON "posts_printed_byline" USING btree ("_order");
  CREATE INDEX "posts_printed_byline_parent_id_idx" ON "posts_printed_byline" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "posts_printed_byline_parent_uuid_idx" ON "posts_printed_byline" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "posts_printed_byline_locales_parent_id_locale_unique" ON "posts_printed_byline_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "posts_hero_image_idx" ON "posts" USING btree ("hero_image_id");
  CREATE UNIQUE INDEX "posts_slug_idx" ON "posts" USING btree ("slug");
  CREATE UNIQUE INDEX "posts_path_idx" ON "posts" USING btree ("path");
  CREATE INDEX "posts_location_idx" ON "posts" USING btree ("location_id");
  CREATE INDEX "posts_event_idx" ON "posts" USING btree ("event_id");
  CREATE INDEX "posts_updated_at_idx" ON "posts" USING btree ("updated_at");
  CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");
  CREATE INDEX "posts_meta_meta_image_idx" ON "posts_locales" USING btree ("meta_image_id","_locale");
  CREATE INDEX "posts__status_idx" ON "posts_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "posts_locales_parent_id_locale_unique" ON "posts_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "posts_rels_order_idx" ON "posts_rels" USING btree ("order");
  CREATE INDEX "posts_rels_parent_idx" ON "posts_rels" USING btree ("parent_id");
  CREATE INDEX "posts_rels_path_idx" ON "posts_rels" USING btree ("path");
  CREATE INDEX "posts_rels_posts_id_idx" ON "posts_rels" USING btree ("posts_id");
  CREATE INDEX "posts_rels_tags_id_idx" ON "posts_rels" USING btree ("tags_id");
  CREATE INDEX "posts_rels_users_id_idx" ON "posts_rels" USING btree ("users_id");
  CREATE INDEX "posts_rels_biographies_id_idx" ON "posts_rels" USING btree ("biographies_id");
  CREATE INDEX "_posts_v_version_printed_byline_order_idx" ON "_posts_v_version_printed_byline" USING btree ("_order");
  CREATE INDEX "_posts_v_version_printed_byline_parent_id_idx" ON "_posts_v_version_printed_byline" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_posts_v_version_printed_byline_locales_parent_id_locale_uni" ON "_posts_v_version_printed_byline_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_posts_v_parent_idx" ON "_posts_v" USING btree ("parent_id");
  CREATE INDEX "_posts_v_version_version_hero_image_idx" ON "_posts_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_posts_v_version_version_slug_idx" ON "_posts_v" USING btree ("version_slug");
  CREATE INDEX "_posts_v_version_version_path_idx" ON "_posts_v" USING btree ("version_path");
  CREATE INDEX "_posts_v_version_version_location_idx" ON "_posts_v" USING btree ("version_location_id");
  CREATE INDEX "_posts_v_version_version_event_idx" ON "_posts_v" USING btree ("version_event_id");
  CREATE INDEX "_posts_v_version_version_updated_at_idx" ON "_posts_v" USING btree ("version_updated_at");
  CREATE INDEX "_posts_v_version_version_created_at_idx" ON "_posts_v" USING btree ("version_created_at");
  CREATE INDEX "_posts_v_created_at_idx" ON "_posts_v" USING btree ("created_at");
  CREATE INDEX "_posts_v_updated_at_idx" ON "_posts_v" USING btree ("updated_at");
  CREATE INDEX "_posts_v_published_locale_idx" ON "_posts_v" USING btree ("published_locale");
  CREATE INDEX "_posts_v_latest_idx" ON "_posts_v" USING btree ("latest");
  CREATE INDEX "_posts_v_autosave_idx" ON "_posts_v" USING btree ("autosave");
  CREATE INDEX "_posts_v_version_meta_version_meta_image_idx" ON "_posts_v_locales" USING btree ("version_meta_image_id","_locale");
  CREATE INDEX "_posts_v_version_version__status_idx" ON "_posts_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_posts_v_locales_parent_id_locale_unique" ON "_posts_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_posts_v_rels_order_idx" ON "_posts_v_rels" USING btree ("order");
  CREATE INDEX "_posts_v_rels_parent_idx" ON "_posts_v_rels" USING btree ("parent_id");
  CREATE INDEX "_posts_v_rels_path_idx" ON "_posts_v_rels" USING btree ("path");
  CREATE INDEX "_posts_v_rels_posts_id_idx" ON "_posts_v_rels" USING btree ("posts_id");
  CREATE INDEX "_posts_v_rels_tags_id_idx" ON "_posts_v_rels" USING btree ("tags_id");
  CREATE INDEX "_posts_v_rels_users_id_idx" ON "_posts_v_rels" USING btree ("users_id");
  CREATE INDEX "_posts_v_rels_biographies_id_idx" ON "_posts_v_rels" USING btree ("biographies_id");
  CREATE INDEX "tags_parent_idx" ON "tags" USING btree ("parent_id");
  CREATE UNIQUE INDEX "tags_slug_idx" ON "tags" USING btree ("slug");
  CREATE INDEX "tags_updated_at_idx" ON "tags" USING btree ("updated_at");
  CREATE INDEX "tags_created_at_idx" ON "tags" USING btree ("created_at");
  CREATE UNIQUE INDEX "tags_locales_parent_id_locale_unique" ON "tags_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "tags_rels_order_idx" ON "tags_rels" USING btree ("order");
  CREATE INDEX "tags_rels_parent_idx" ON "tags_rels" USING btree ("parent_id");
  CREATE INDEX "tags_rels_path_idx" ON "tags_rels" USING btree ("path");
  CREATE INDEX "tags_rels_users_id_idx" ON "tags_rels" USING btree ("users_id");
  CREATE INDEX "legal_documents_type_idx" ON "legal_documents" USING btree ("type");
  CREATE UNIQUE INDEX "legal_documents_slug_idx" ON "legal_documents" USING btree ("slug");
  CREATE INDEX "legal_documents_updated_at_idx" ON "legal_documents" USING btree ("updated_at");
  CREATE INDEX "legal_documents_created_at_idx" ON "legal_documents" USING btree ("created_at");
  CREATE INDEX "legal_documents__status_idx" ON "legal_documents_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "legal_documents_locales_parent_id_locale_unique" ON "legal_documents_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "legal_documents_rels_order_idx" ON "legal_documents_rels" USING btree ("order");
  CREATE INDEX "legal_documents_rels_parent_idx" ON "legal_documents_rels" USING btree ("parent_id");
  CREATE INDEX "legal_documents_rels_path_idx" ON "legal_documents_rels" USING btree ("path");
  CREATE INDEX "legal_documents_rels_users_id_idx" ON "legal_documents_rels" USING btree ("users_id");
  CREATE INDEX "_legal_documents_v_parent_idx" ON "_legal_documents_v" USING btree ("parent_id");
  CREATE INDEX "_legal_documents_v_version_version_type_idx" ON "_legal_documents_v" USING btree ("version_type");
  CREATE INDEX "_legal_documents_v_version_version_slug_idx" ON "_legal_documents_v" USING btree ("version_slug");
  CREATE INDEX "_legal_documents_v_version_version_updated_at_idx" ON "_legal_documents_v" USING btree ("version_updated_at");
  CREATE INDEX "_legal_documents_v_version_version_created_at_idx" ON "_legal_documents_v" USING btree ("version_created_at");
  CREATE INDEX "_legal_documents_v_created_at_idx" ON "_legal_documents_v" USING btree ("created_at");
  CREATE INDEX "_legal_documents_v_updated_at_idx" ON "_legal_documents_v" USING btree ("updated_at");
  CREATE INDEX "_legal_documents_v_published_locale_idx" ON "_legal_documents_v" USING btree ("published_locale");
  CREATE INDEX "_legal_documents_v_latest_idx" ON "_legal_documents_v" USING btree ("latest");
  CREATE INDEX "_legal_documents_v_version_version__status_idx" ON "_legal_documents_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_legal_documents_v_locales_parent_id_locale_unique" ON "_legal_documents_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_legal_documents_v_rels_order_idx" ON "_legal_documents_v_rels" USING btree ("order");
  CREATE INDEX "_legal_documents_v_rels_parent_idx" ON "_legal_documents_v_rels" USING btree ("parent_id");
  CREATE INDEX "_legal_documents_v_rels_path_idx" ON "_legal_documents_v_rels" USING btree ("path");
  CREATE INDEX "_legal_documents_v_rels_users_id_idx" ON "_legal_documents_v_rels" USING btree ("users_id");
  CREATE INDEX "albums_access_idx" ON "albums" USING btree ("access");
  CREATE INDEX "albums_consent_consent_by_idx" ON "albums" USING btree ("consent_by_id");
  CREATE INDEX "albums_cover_idx" ON "albums" USING btree ("cover_id");
  CREATE INDEX "albums_date_idx" ON "albums" USING btree ("date");
  CREATE UNIQUE INDEX "albums_slug_idx" ON "albums" USING btree ("slug");
  CREATE INDEX "albums_location_idx" ON "albums" USING btree ("location_id");
  CREATE INDEX "albums_event_idx" ON "albums" USING btree ("event_id");
  CREATE INDEX "albums_updated_at_idx" ON "albums" USING btree ("updated_at");
  CREATE INDEX "albums_created_at_idx" ON "albums" USING btree ("created_at");
  CREATE INDEX "albums__status_idx" ON "albums_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "albums_locales_parent_id_locale_unique" ON "albums_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "albums_rels_order_idx" ON "albums_rels" USING btree ("order");
  CREATE INDEX "albums_rels_parent_idx" ON "albums_rels" USING btree ("parent_id");
  CREATE INDEX "albums_rels_path_idx" ON "albums_rels" USING btree ("path");
  CREATE INDEX "albums_rels_tags_id_idx" ON "albums_rels" USING btree ("tags_id");
  CREATE INDEX "albums_rels_users_id_idx" ON "albums_rels" USING btree ("users_id");
  CREATE INDEX "_albums_v_parent_idx" ON "_albums_v" USING btree ("parent_id");
  CREATE INDEX "_albums_v_version_version_access_idx" ON "_albums_v" USING btree ("version_access");
  CREATE INDEX "_albums_v_version_consent_version_consent_by_idx" ON "_albums_v" USING btree ("version_consent_by_id");
  CREATE INDEX "_albums_v_version_version_cover_idx" ON "_albums_v" USING btree ("version_cover_id");
  CREATE INDEX "_albums_v_version_version_date_idx" ON "_albums_v" USING btree ("version_date");
  CREATE INDEX "_albums_v_version_version_slug_idx" ON "_albums_v" USING btree ("version_slug");
  CREATE INDEX "_albums_v_version_version_location_idx" ON "_albums_v" USING btree ("version_location_id");
  CREATE INDEX "_albums_v_version_version_event_idx" ON "_albums_v" USING btree ("version_event_id");
  CREATE INDEX "_albums_v_version_version_updated_at_idx" ON "_albums_v" USING btree ("version_updated_at");
  CREATE INDEX "_albums_v_version_version_created_at_idx" ON "_albums_v" USING btree ("version_created_at");
  CREATE INDEX "_albums_v_created_at_idx" ON "_albums_v" USING btree ("created_at");
  CREATE INDEX "_albums_v_updated_at_idx" ON "_albums_v" USING btree ("updated_at");
  CREATE INDEX "_albums_v_published_locale_idx" ON "_albums_v" USING btree ("published_locale");
  CREATE INDEX "_albums_v_latest_idx" ON "_albums_v" USING btree ("latest");
  CREATE INDEX "_albums_v_version_version__status_idx" ON "_albums_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_albums_v_locales_parent_id_locale_unique" ON "_albums_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_albums_v_rels_order_idx" ON "_albums_v_rels" USING btree ("order");
  CREATE INDEX "_albums_v_rels_parent_idx" ON "_albums_v_rels" USING btree ("parent_id");
  CREATE INDEX "_albums_v_rels_path_idx" ON "_albums_v_rels" USING btree ("path");
  CREATE INDEX "_albums_v_rels_tags_id_idx" ON "_albums_v_rels" USING btree ("tags_id");
  CREATE INDEX "_albums_v_rels_users_id_idx" ON "_albums_v_rels" USING btree ("users_id");
  CREATE INDEX "album_photos__album_photos_photos_order_idx" ON "album_photos" USING btree ("_album_photos_photos_order");
  CREATE INDEX "album_photos_album_idx" ON "album_photos" USING btree ("album_id");
  CREATE INDEX "album_photos_review_review_status_idx" ON "album_photos" USING btree ("review_status");
  CREATE INDEX "album_photos_review_review_by_idx" ON "album_photos" USING btree ("review_by_id");
  CREATE INDEX "album_photos_access_idx" ON "album_photos" USING btree ("access");
  CREATE INDEX "album_photos_album_access_idx" ON "album_photos" USING btree ("album_access");
  CREATE INDEX "album_photos_updated_at_idx" ON "album_photos" USING btree ("updated_at");
  CREATE INDEX "album_photos_created_at_idx" ON "album_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "album_photos_filename_idx" ON "album_photos" USING btree ("filename");
  CREATE INDEX "album_photos_original_original_filename_idx" ON "album_photos" USING btree ("original_filename");
  CREATE INDEX "album_photos_variants_thumbnail_variants_thumbnail_filen_idx" ON "album_photos" USING btree ("variants_thumbnail_filename");
  CREATE INDEX "album_photos_variants_square_variants_square_filename_idx" ON "album_photos" USING btree ("variants_square_filename");
  CREATE INDEX "album_photos_variants_small_variants_small_filename_idx" ON "album_photos" USING btree ("variants_small_filename");
  CREATE INDEX "album_photos_variants_medium_variants_medium_filename_idx" ON "album_photos" USING btree ("variants_medium_filename");
  CREATE INDEX "album_photos_variants_large_variants_large_filename_idx" ON "album_photos" USING btree ("variants_large_filename");
  CREATE INDEX "album_photos_variants_xlarge_variants_xlarge_filename_idx" ON "album_photos" USING btree ("variants_xlarge_filename");
  CREATE UNIQUE INDEX "album_photos_locales_parent_id_locale_unique" ON "album_photos_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "album_photos_texts_order_parent" ON "album_photos_texts" USING btree ("order","parent_id");
  CREATE INDEX "album_photos_texts_locale_parent" ON "album_photos_texts" USING btree ("locale","parent_id");
  CREATE INDEX "album_photos_rels_order_idx" ON "album_photos_rels" USING btree ("order");
  CREATE INDEX "album_photos_rels_parent_idx" ON "album_photos_rels" USING btree ("parent_id");
  CREATE INDEX "album_photos_rels_path_idx" ON "album_photos_rels" USING btree ("path");
  CREATE INDEX "album_photos_rels_tags_id_idx" ON "album_photos_rels" USING btree ("tags_id");
  CREATE INDEX "album_photos_rels_users_id_idx" ON "album_photos_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "biographies_slug_idx" ON "biographies" USING btree ("slug");
  CREATE INDEX "biographies_portrait_idx" ON "biographies" USING btree ("portrait_id");
  CREATE INDEX "biographies_born_born_date_idx" ON "biographies" USING btree ("born_date");
  CREATE INDEX "biographies_born_born_month_idx" ON "biographies" USING btree ("born_month");
  CREATE INDEX "biographies_died_died_date_idx" ON "biographies" USING btree ("died_date");
  CREATE INDEX "biographies_died_died_month_idx" ON "biographies" USING btree ("died_month");
  CREATE INDEX "biographies_link_link_page_idx" ON "biographies" USING btree ("link_page_id");
  CREATE INDEX "biographies_updated_at_idx" ON "biographies" USING btree ("updated_at");
  CREATE INDEX "biographies_created_at_idx" ON "biographies" USING btree ("created_at");
  CREATE INDEX "biographies__status_idx" ON "biographies_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "biographies_locales_parent_id_locale_unique" ON "biographies_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "biographies_rels_order_idx" ON "biographies_rels" USING btree ("order");
  CREATE INDEX "biographies_rels_parent_idx" ON "biographies_rels" USING btree ("parent_id");
  CREATE INDEX "biographies_rels_path_idx" ON "biographies_rels" USING btree ("path");
  CREATE INDEX "biographies_rels_users_id_idx" ON "biographies_rels" USING btree ("users_id");
  CREATE INDEX "_biographies_v_parent_idx" ON "_biographies_v" USING btree ("parent_id");
  CREATE INDEX "_biographies_v_version_version_slug_idx" ON "_biographies_v" USING btree ("version_slug");
  CREATE INDEX "_biographies_v_version_version_portrait_idx" ON "_biographies_v" USING btree ("version_portrait_id");
  CREATE INDEX "_biographies_v_version_born_version_born_date_idx" ON "_biographies_v" USING btree ("version_born_date");
  CREATE INDEX "_biographies_v_version_born_version_born_month_idx" ON "_biographies_v" USING btree ("version_born_month");
  CREATE INDEX "_biographies_v_version_died_version_died_date_idx" ON "_biographies_v" USING btree ("version_died_date");
  CREATE INDEX "_biographies_v_version_died_version_died_month_idx" ON "_biographies_v" USING btree ("version_died_month");
  CREATE INDEX "_biographies_v_version_link_version_link_page_idx" ON "_biographies_v" USING btree ("version_link_page_id");
  CREATE INDEX "_biographies_v_version_version_updated_at_idx" ON "_biographies_v" USING btree ("version_updated_at");
  CREATE INDEX "_biographies_v_version_version_created_at_idx" ON "_biographies_v" USING btree ("version_created_at");
  CREATE INDEX "_biographies_v_created_at_idx" ON "_biographies_v" USING btree ("created_at");
  CREATE INDEX "_biographies_v_updated_at_idx" ON "_biographies_v" USING btree ("updated_at");
  CREATE INDEX "_biographies_v_published_locale_idx" ON "_biographies_v" USING btree ("published_locale");
  CREATE INDEX "_biographies_v_latest_idx" ON "_biographies_v" USING btree ("latest");
  CREATE INDEX "_biographies_v_version_version__status_idx" ON "_biographies_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_biographies_v_locales_parent_id_locale_unique" ON "_biographies_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_biographies_v_rels_order_idx" ON "_biographies_v_rels" USING btree ("order");
  CREATE INDEX "_biographies_v_rels_parent_idx" ON "_biographies_v_rels" USING btree ("parent_id");
  CREATE INDEX "_biographies_v_rels_path_idx" ON "_biographies_v_rels" USING btree ("path");
  CREATE INDEX "_biographies_v_rels_users_id_idx" ON "_biographies_v_rels" USING btree ("users_id");
  CREATE INDEX "places_parent_idx" ON "places" USING btree ("parent_id");
  CREATE UNIQUE INDEX "places_slug_idx" ON "places" USING btree ("slug");
  CREATE INDEX "places_picture_idx" ON "places" USING btree ("picture_id");
  CREATE INDEX "places_link_link_page_idx" ON "places" USING btree ("link_page_id");
  CREATE INDEX "places_updated_at_idx" ON "places" USING btree ("updated_at");
  CREATE INDEX "places_created_at_idx" ON "places" USING btree ("created_at");
  CREATE INDEX "places__status_idx" ON "places_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "places_locales_parent_id_locale_unique" ON "places_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "places_rels_order_idx" ON "places_rels" USING btree ("order");
  CREATE INDEX "places_rels_parent_idx" ON "places_rels" USING btree ("parent_id");
  CREATE INDEX "places_rels_path_idx" ON "places_rels" USING btree ("path");
  CREATE INDEX "places_rels_users_id_idx" ON "places_rels" USING btree ("users_id");
  CREATE INDEX "_places_v_parent_idx" ON "_places_v" USING btree ("parent_id");
  CREATE INDEX "_places_v_version_version_parent_idx" ON "_places_v" USING btree ("version_parent_id");
  CREATE INDEX "_places_v_version_version_slug_idx" ON "_places_v" USING btree ("version_slug");
  CREATE INDEX "_places_v_version_version_picture_idx" ON "_places_v" USING btree ("version_picture_id");
  CREATE INDEX "_places_v_version_link_version_link_page_idx" ON "_places_v" USING btree ("version_link_page_id");
  CREATE INDEX "_places_v_version_version_updated_at_idx" ON "_places_v" USING btree ("version_updated_at");
  CREATE INDEX "_places_v_version_version_created_at_idx" ON "_places_v" USING btree ("version_created_at");
  CREATE INDEX "_places_v_created_at_idx" ON "_places_v" USING btree ("created_at");
  CREATE INDEX "_places_v_updated_at_idx" ON "_places_v" USING btree ("updated_at");
  CREATE INDEX "_places_v_published_locale_idx" ON "_places_v" USING btree ("published_locale");
  CREATE INDEX "_places_v_latest_idx" ON "_places_v" USING btree ("latest");
  CREATE INDEX "_places_v_version_version__status_idx" ON "_places_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_places_v_locales_parent_id_locale_unique" ON "_places_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_places_v_rels_order_idx" ON "_places_v_rels" USING btree ("order");
  CREATE INDEX "_places_v_rels_parent_idx" ON "_places_v_rels" USING btree ("parent_id");
  CREATE INDEX "_places_v_rels_path_idx" ON "_places_v_rels" USING btree ("path");
  CREATE INDEX "_places_v_rels_users_id_idx" ON "_places_v_rels" USING btree ("users_id");
  CREATE INDEX "facilities_hours_days_order_idx" ON "facilities_hours_days" USING btree ("order");
  CREATE INDEX "facilities_hours_days_parent_idx" ON "facilities_hours_days" USING btree ("parent_id");
  CREATE INDEX "facilities_hours_order_idx" ON "facilities_hours" USING btree ("_order");
  CREATE INDEX "facilities_hours_parent_id_idx" ON "facilities_hours" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "facilities_hours_parent_uuid_idx" ON "facilities_hours" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "facilities_hours_locales_parent_id_locale_unique" ON "facilities_hours_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "facilities_parent_idx" ON "facilities" USING btree ("parent_id");
  CREATE UNIQUE INDEX "facilities_slug_idx" ON "facilities" USING btree ("slug");
  CREATE INDEX "facilities_picture_idx" ON "facilities" USING btree ("picture_id");
  CREATE INDEX "facilities_link_link_page_idx" ON "facilities" USING btree ("link_page_id");
  CREATE INDEX "facilities_location_idx" ON "facilities" USING btree ("location_id");
  CREATE INDEX "facilities_updated_at_idx" ON "facilities" USING btree ("updated_at");
  CREATE INDEX "facilities_created_at_idx" ON "facilities" USING btree ("created_at");
  CREATE INDEX "facilities__status_idx" ON "facilities_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "facilities_locales_parent_id_locale_unique" ON "facilities_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "facilities_rels_order_idx" ON "facilities_rels" USING btree ("order");
  CREATE INDEX "facilities_rels_parent_idx" ON "facilities_rels" USING btree ("parent_id");
  CREATE INDEX "facilities_rels_path_idx" ON "facilities_rels" USING btree ("path");
  CREATE INDEX "facilities_rels_users_id_idx" ON "facilities_rels" USING btree ("users_id");
  CREATE INDEX "_facilities_v_version_hours_days_order_idx" ON "_facilities_v_version_hours_days" USING btree ("order");
  CREATE INDEX "_facilities_v_version_hours_days_parent_idx" ON "_facilities_v_version_hours_days" USING btree ("parent_id");
  CREATE INDEX "_facilities_v_version_hours_order_idx" ON "_facilities_v_version_hours" USING btree ("_order");
  CREATE INDEX "_facilities_v_version_hours_parent_id_idx" ON "_facilities_v_version_hours" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_facilities_v_version_hours_locales_parent_id_locale_unique" ON "_facilities_v_version_hours_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_facilities_v_parent_idx" ON "_facilities_v" USING btree ("parent_id");
  CREATE INDEX "_facilities_v_version_version_parent_idx" ON "_facilities_v" USING btree ("version_parent_id");
  CREATE INDEX "_facilities_v_version_version_slug_idx" ON "_facilities_v" USING btree ("version_slug");
  CREATE INDEX "_facilities_v_version_version_picture_idx" ON "_facilities_v" USING btree ("version_picture_id");
  CREATE INDEX "_facilities_v_version_link_version_link_page_idx" ON "_facilities_v" USING btree ("version_link_page_id");
  CREATE INDEX "_facilities_v_version_version_location_idx" ON "_facilities_v" USING btree ("version_location_id");
  CREATE INDEX "_facilities_v_version_version_updated_at_idx" ON "_facilities_v" USING btree ("version_updated_at");
  CREATE INDEX "_facilities_v_version_version_created_at_idx" ON "_facilities_v" USING btree ("version_created_at");
  CREATE INDEX "_facilities_v_created_at_idx" ON "_facilities_v" USING btree ("created_at");
  CREATE INDEX "_facilities_v_updated_at_idx" ON "_facilities_v" USING btree ("updated_at");
  CREATE INDEX "_facilities_v_published_locale_idx" ON "_facilities_v" USING btree ("published_locale");
  CREATE INDEX "_facilities_v_latest_idx" ON "_facilities_v" USING btree ("latest");
  CREATE INDEX "_facilities_v_version_version__status_idx" ON "_facilities_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_facilities_v_locales_parent_id_locale_unique" ON "_facilities_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_facilities_v_rels_order_idx" ON "_facilities_v_rels" USING btree ("order");
  CREATE INDEX "_facilities_v_rels_parent_idx" ON "_facilities_v_rels" USING btree ("parent_id");
  CREATE INDEX "_facilities_v_rels_path_idx" ON "_facilities_v_rels" USING btree ("path");
  CREATE INDEX "_facilities_v_rels_users_id_idx" ON "_facilities_v_rels" USING btree ("users_id");
  CREATE INDEX "timeline_entries_when_when_date_idx" ON "timeline_entries" USING btree ("when_date");
  CREATE INDEX "timeline_entries_when_when_month_idx" ON "timeline_entries" USING btree ("when_month");
  CREATE INDEX "timeline_entries_picture_idx" ON "timeline_entries" USING btree ("picture_id");
  CREATE INDEX "timeline_entries_place_idx" ON "timeline_entries" USING btree ("place_id");
  CREATE INDEX "timeline_entries_link_link_page_idx" ON "timeline_entries" USING btree ("link_page_id");
  CREATE INDEX "timeline_entries_location_idx" ON "timeline_entries" USING btree ("location_id");
  CREATE INDEX "timeline_entries_updated_at_idx" ON "timeline_entries" USING btree ("updated_at");
  CREATE INDEX "timeline_entries_created_at_idx" ON "timeline_entries" USING btree ("created_at");
  CREATE INDEX "timeline_entries__status_idx" ON "timeline_entries_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "timeline_entries_locales_parent_id_locale_unique" ON "timeline_entries_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "timeline_entries_rels_order_idx" ON "timeline_entries_rels" USING btree ("order");
  CREATE INDEX "timeline_entries_rels_parent_idx" ON "timeline_entries_rels" USING btree ("parent_id");
  CREATE INDEX "timeline_entries_rels_path_idx" ON "timeline_entries_rels" USING btree ("path");
  CREATE INDEX "timeline_entries_rels_biographies_id_idx" ON "timeline_entries_rels" USING btree ("biographies_id");
  CREATE INDEX "timeline_entries_rels_users_id_idx" ON "timeline_entries_rels" USING btree ("users_id");
  CREATE INDEX "_timeline_entries_v_parent_idx" ON "_timeline_entries_v" USING btree ("parent_id");
  CREATE INDEX "_timeline_entries_v_version_when_version_when_date_idx" ON "_timeline_entries_v" USING btree ("version_when_date");
  CREATE INDEX "_timeline_entries_v_version_when_version_when_month_idx" ON "_timeline_entries_v" USING btree ("version_when_month");
  CREATE INDEX "_timeline_entries_v_version_version_picture_idx" ON "_timeline_entries_v" USING btree ("version_picture_id");
  CREATE INDEX "_timeline_entries_v_version_version_place_idx" ON "_timeline_entries_v" USING btree ("version_place_id");
  CREATE INDEX "_timeline_entries_v_version_link_version_link_page_idx" ON "_timeline_entries_v" USING btree ("version_link_page_id");
  CREATE INDEX "_timeline_entries_v_version_version_location_idx" ON "_timeline_entries_v" USING btree ("version_location_id");
  CREATE INDEX "_timeline_entries_v_version_version_updated_at_idx" ON "_timeline_entries_v" USING btree ("version_updated_at");
  CREATE INDEX "_timeline_entries_v_version_version_created_at_idx" ON "_timeline_entries_v" USING btree ("version_created_at");
  CREATE INDEX "_timeline_entries_v_created_at_idx" ON "_timeline_entries_v" USING btree ("created_at");
  CREATE INDEX "_timeline_entries_v_updated_at_idx" ON "_timeline_entries_v" USING btree ("updated_at");
  CREATE INDEX "_timeline_entries_v_published_locale_idx" ON "_timeline_entries_v" USING btree ("published_locale");
  CREATE INDEX "_timeline_entries_v_latest_idx" ON "_timeline_entries_v" USING btree ("latest");
  CREATE INDEX "_timeline_entries_v_version_version__status_idx" ON "_timeline_entries_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_timeline_entries_v_locales_parent_id_locale_unique" ON "_timeline_entries_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_timeline_entries_v_rels_order_idx" ON "_timeline_entries_v_rels" USING btree ("order");
  CREATE INDEX "_timeline_entries_v_rels_parent_idx" ON "_timeline_entries_v_rels" USING btree ("parent_id");
  CREATE INDEX "_timeline_entries_v_rels_path_idx" ON "_timeline_entries_v_rels" USING btree ("path");
  CREATE INDEX "_timeline_entries_v_rels_biographies_id_idx" ON "_timeline_entries_v_rels" USING btree ("biographies_id");
  CREATE INDEX "_timeline_entries_v_rels_users_id_idx" ON "_timeline_entries_v_rels" USING btree ("users_id");
  CREATE INDEX "quotes_speaker_idx" ON "quotes" USING btree ("speaker_id");
  CREATE INDEX "quotes_updated_at_idx" ON "quotes" USING btree ("updated_at");
  CREATE INDEX "quotes_created_at_idx" ON "quotes" USING btree ("created_at");
  CREATE INDEX "quotes__status_idx" ON "quotes_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "quotes_locales_parent_id_locale_unique" ON "quotes_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "quotes_rels_order_idx" ON "quotes_rels" USING btree ("order");
  CREATE INDEX "quotes_rels_parent_idx" ON "quotes_rels" USING btree ("parent_id");
  CREATE INDEX "quotes_rels_path_idx" ON "quotes_rels" USING btree ("path");
  CREATE INDEX "quotes_rels_users_id_idx" ON "quotes_rels" USING btree ("users_id");
  CREATE INDEX "_quotes_v_parent_idx" ON "_quotes_v" USING btree ("parent_id");
  CREATE INDEX "_quotes_v_version_version_speaker_idx" ON "_quotes_v" USING btree ("version_speaker_id");
  CREATE INDEX "_quotes_v_version_version_updated_at_idx" ON "_quotes_v" USING btree ("version_updated_at");
  CREATE INDEX "_quotes_v_version_version_created_at_idx" ON "_quotes_v" USING btree ("version_created_at");
  CREATE INDEX "_quotes_v_created_at_idx" ON "_quotes_v" USING btree ("created_at");
  CREATE INDEX "_quotes_v_updated_at_idx" ON "_quotes_v" USING btree ("updated_at");
  CREATE INDEX "_quotes_v_published_locale_idx" ON "_quotes_v" USING btree ("published_locale");
  CREATE INDEX "_quotes_v_latest_idx" ON "_quotes_v" USING btree ("latest");
  CREATE INDEX "_quotes_v_version_version__status_idx" ON "_quotes_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_quotes_v_locales_parent_id_locale_unique" ON "_quotes_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_quotes_v_rels_order_idx" ON "_quotes_v_rels" USING btree ("order");
  CREATE INDEX "_quotes_v_rels_parent_idx" ON "_quotes_v_rels" USING btree ("parent_id");
  CREATE INDEX "_quotes_v_rels_path_idx" ON "_quotes_v_rels" USING btree ("path");
  CREATE INDEX "_quotes_v_rels_users_id_idx" ON "_quotes_v_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "redirects" USING btree ("from");
  CREATE INDEX "redirects_origin_idx" ON "redirects" USING btree ("origin");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_pages_id_idx" ON "redirects_rels" USING btree ("pages_id");
  CREATE INDEX "redirects_rels_posts_id_idx" ON "redirects_rels" USING btree ("posts_id");
  CREATE INDEX "redirects_rels_events_id_idx" ON "redirects_rels" USING btree ("events_id");
  CREATE INDEX "redirects_rels_products_id_idx" ON "redirects_rels" USING btree ("products_id");
  CREATE INDEX "redirects_rels_legal_documents_id_idx" ON "redirects_rels" USING btree ("legal_documents_id");
  CREATE INDEX "redirects_rels_albums_id_idx" ON "redirects_rels" USING btree ("albums_id");
  CREATE INDEX "redirects_rels_publications_id_idx" ON "redirects_rels" USING btree ("publications_id");
  CREATE INDEX "redirects_rels_publication_entries_id_idx" ON "redirects_rels" USING btree ("publication_entries_id");
  CREATE INDEX "redirects_rels_locations_id_idx" ON "redirects_rels" USING btree ("locations_id");
  CREATE INDEX "redirects_rels_users_id_idx" ON "redirects_rels" USING btree ("users_id");
  CREATE INDEX "forms_blocks_checkbox_order_idx" ON "forms_blocks_checkbox" USING btree ("_order");
  CREATE INDEX "forms_blocks_checkbox_parent_id_idx" ON "forms_blocks_checkbox" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_checkbox_path_idx" ON "forms_blocks_checkbox" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_checkbox_locales_parent_id_locale_unique" ON "forms_blocks_checkbox_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_country_order_idx" ON "forms_blocks_country" USING btree ("_order");
  CREATE INDEX "forms_blocks_country_parent_id_idx" ON "forms_blocks_country" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_country_path_idx" ON "forms_blocks_country" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_country_locales_parent_id_locale_unique" ON "forms_blocks_country_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_email_order_idx" ON "forms_blocks_email" USING btree ("_order");
  CREATE INDEX "forms_blocks_email_parent_id_idx" ON "forms_blocks_email" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_email_path_idx" ON "forms_blocks_email" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_email_locales_parent_id_locale_unique" ON "forms_blocks_email_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_message_order_idx" ON "forms_blocks_message" USING btree ("_order");
  CREATE INDEX "forms_blocks_message_parent_id_idx" ON "forms_blocks_message" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_message_path_idx" ON "forms_blocks_message" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_message_locales_parent_id_locale_unique" ON "forms_blocks_message_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_number_order_idx" ON "forms_blocks_number" USING btree ("_order");
  CREATE INDEX "forms_blocks_number_parent_id_idx" ON "forms_blocks_number" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_number_path_idx" ON "forms_blocks_number" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_number_locales_parent_id_locale_unique" ON "forms_blocks_number_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_select_options_order_idx" ON "forms_blocks_select_options" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_options_parent_id_idx" ON "forms_blocks_select_options" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "forms_blocks_select_options_parent_uuid_idx" ON "forms_blocks_select_options" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "forms_blocks_select_options_locales_parent_id_locale_unique" ON "forms_blocks_select_options_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_select_order_idx" ON "forms_blocks_select" USING btree ("_order");
  CREATE INDEX "forms_blocks_select_parent_id_idx" ON "forms_blocks_select" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_select_path_idx" ON "forms_blocks_select" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_select_locales_parent_id_locale_unique" ON "forms_blocks_select_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_state_order_idx" ON "forms_blocks_state" USING btree ("_order");
  CREATE INDEX "forms_blocks_state_parent_id_idx" ON "forms_blocks_state" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_state_path_idx" ON "forms_blocks_state" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_state_locales_parent_id_locale_unique" ON "forms_blocks_state_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_text_order_idx" ON "forms_blocks_text" USING btree ("_order");
  CREATE INDEX "forms_blocks_text_parent_id_idx" ON "forms_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_text_path_idx" ON "forms_blocks_text" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_text_locales_parent_id_locale_unique" ON "forms_blocks_text_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_blocks_textarea_order_idx" ON "forms_blocks_textarea" USING btree ("_order");
  CREATE INDEX "forms_blocks_textarea_parent_id_idx" ON "forms_blocks_textarea" USING btree ("_parent_id");
  CREATE INDEX "forms_blocks_textarea_path_idx" ON "forms_blocks_textarea" USING btree ("_path");
  CREATE UNIQUE INDEX "forms_blocks_textarea_locales_parent_id_locale_unique" ON "forms_blocks_textarea_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_emails_order_idx" ON "forms_emails" USING btree ("_order");
  CREATE INDEX "forms_emails_parent_id_idx" ON "forms_emails" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "forms_emails_parent_uuid_idx" ON "forms_emails" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "forms_emails_locales_parent_id_locale_unique" ON "forms_emails_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_routes_to_order_idx" ON "forms_routes_to" USING btree ("_order");
  CREATE INDEX "forms_routes_to_parent_id_idx" ON "forms_routes_to" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "forms_routes_to_parent_uuid_idx" ON "forms_routes_to" USING btree ("_parent_id","_uuid");
  CREATE INDEX "forms_routes_to_location_idx" ON "forms_routes_to" USING btree ("location_id");
  CREATE INDEX "forms_routes_order_idx" ON "forms_routes" USING btree ("_order");
  CREATE INDEX "forms_routes_parent_id_idx" ON "forms_routes" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "forms_routes_parent_uuid_idx" ON "forms_routes" USING btree ("_parent_id","_uuid");
  CREATE INDEX "forms_updated_at_idx" ON "forms" USING btree ("updated_at");
  CREATE INDEX "forms_created_at_idx" ON "forms" USING btree ("created_at");
  CREATE UNIQUE INDEX "forms_locales_parent_id_locale_unique" ON "forms_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "forms_rels_order_idx" ON "forms_rels" USING btree ("order");
  CREATE INDEX "forms_rels_parent_idx" ON "forms_rels" USING btree ("parent_id");
  CREATE INDEX "forms_rels_path_idx" ON "forms_rels" USING btree ("path");
  CREATE INDEX "forms_rels_users_id_idx" ON "forms_rels" USING btree ("users_id");
  CREATE INDEX "form_submissions_submission_data_order_idx" ON "form_submissions_submission_data" USING btree ("_order");
  CREATE INDEX "form_submissions_submission_data_parent_id_idx" ON "form_submissions_submission_data" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "form_submissions_submission_data_parent_uuid_idx" ON "form_submissions_submission_data" USING btree ("_parent_id","_uuid");
  CREATE INDEX "form_submissions_form_idx" ON "form_submissions" USING btree ("form_id");
  CREATE INDEX "form_submissions_updated_at_idx" ON "form_submissions" USING btree ("updated_at");
  CREATE INDEX "form_submissions_created_at_idx" ON "form_submissions" USING btree ("created_at");
  CREATE INDEX "form_submissions_rels_order_idx" ON "form_submissions_rels" USING btree ("order");
  CREATE INDEX "form_submissions_rels_parent_idx" ON "form_submissions_rels" USING btree ("parent_id");
  CREATE INDEX "form_submissions_rels_path_idx" ON "form_submissions_rels" USING btree ("path");
  CREATE INDEX "form_submissions_rels_users_id_idx" ON "form_submissions_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "publications_slug_idx" ON "publications" USING btree ("slug");
  CREATE INDEX "publications_cover_idx" ON "publications" USING btree ("cover_id");
  CREATE INDEX "publications_original_idx" ON "publications" USING btree ("original_id");
  CREATE INDEX "publications_access_idx" ON "publications" USING btree ("access");
  CREATE INDEX "publications_updated_at_idx" ON "publications" USING btree ("updated_at");
  CREATE INDEX "publications_created_at_idx" ON "publications" USING btree ("created_at");
  CREATE INDEX "publications_meta_meta_image_idx" ON "publications_locales" USING btree ("meta_image_id","_locale");
  CREATE INDEX "publications__status_idx" ON "publications_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "publications_locales_parent_id_locale_unique" ON "publications_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "publications_rels_order_idx" ON "publications_rels" USING btree ("order");
  CREATE INDEX "publications_rels_parent_idx" ON "publications_rels" USING btree ("parent_id");
  CREATE INDEX "publications_rels_path_idx" ON "publications_rels" USING btree ("path");
  CREATE INDEX "publications_rels_biographies_id_idx" ON "publications_rels" USING btree ("biographies_id");
  CREATE INDEX "publications_rels_users_id_idx" ON "publications_rels" USING btree ("users_id");
  CREATE INDEX "_publications_v_parent_idx" ON "_publications_v" USING btree ("parent_id");
  CREATE INDEX "_publications_v_version_version_slug_idx" ON "_publications_v" USING btree ("version_slug");
  CREATE INDEX "_publications_v_version_version_cover_idx" ON "_publications_v" USING btree ("version_cover_id");
  CREATE INDEX "_publications_v_version_version_original_idx" ON "_publications_v" USING btree ("version_original_id");
  CREATE INDEX "_publications_v_version_version_access_idx" ON "_publications_v" USING btree ("version_access");
  CREATE INDEX "_publications_v_version_version_updated_at_idx" ON "_publications_v" USING btree ("version_updated_at");
  CREATE INDEX "_publications_v_version_version_created_at_idx" ON "_publications_v" USING btree ("version_created_at");
  CREATE INDEX "_publications_v_created_at_idx" ON "_publications_v" USING btree ("created_at");
  CREATE INDEX "_publications_v_updated_at_idx" ON "_publications_v" USING btree ("updated_at");
  CREATE INDEX "_publications_v_published_locale_idx" ON "_publications_v" USING btree ("published_locale");
  CREATE INDEX "_publications_v_latest_idx" ON "_publications_v" USING btree ("latest");
  CREATE INDEX "_publications_v_version_meta_version_meta_image_idx" ON "_publications_v_locales" USING btree ("version_meta_image_id","_locale");
  CREATE INDEX "_publications_v_version_version__status_idx" ON "_publications_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_publications_v_locales_parent_id_locale_unique" ON "_publications_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_publications_v_rels_order_idx" ON "_publications_v_rels" USING btree ("order");
  CREATE INDEX "_publications_v_rels_parent_idx" ON "_publications_v_rels" USING btree ("parent_id");
  CREATE INDEX "_publications_v_rels_path_idx" ON "_publications_v_rels" USING btree ("path");
  CREATE INDEX "_publications_v_rels_biographies_id_idx" ON "_publications_v_rels" USING btree ("biographies_id");
  CREATE INDEX "_publications_v_rels_users_id_idx" ON "_publications_v_rels" USING btree ("users_id");
  CREATE INDEX "publication_entries__order_idx" ON "publication_entries" USING btree ("_order");
  CREATE INDEX "publication_entries_parent_idx" ON "publication_entries" USING btree ("parent_id");
  CREATE INDEX "publication_entries_slug_idx" ON "publication_entries" USING btree ("slug");
  CREATE INDEX "publication_entries_publication_idx" ON "publication_entries" USING btree ("publication_id");
  CREATE INDEX "publication_entries_path_idx" ON "publication_entries" USING btree ("path");
  CREATE INDEX "publication_entries_series_idx" ON "publication_entries" USING btree ("series_id");
  CREATE INDEX "publication_entries_access_idx" ON "publication_entries" USING btree ("access");
  CREATE INDEX "publication_entries_updated_at_idx" ON "publication_entries" USING btree ("updated_at");
  CREATE INDEX "publication_entries_created_at_idx" ON "publication_entries" USING btree ("created_at");
  CREATE UNIQUE INDEX "publication_path_idx" ON "publication_entries" USING btree ("publication_id","path");
  CREATE INDEX "publication_entries__status_idx" ON "publication_entries_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "publication_entries_locales_parent_id_locale_unique" ON "publication_entries_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "publication_entries_rels_order_idx" ON "publication_entries_rels" USING btree ("order");
  CREATE INDEX "publication_entries_rels_parent_idx" ON "publication_entries_rels" USING btree ("parent_id");
  CREATE INDEX "publication_entries_rels_path_idx" ON "publication_entries_rels" USING btree ("path");
  CREATE INDEX "publication_entries_rels_biographies_id_idx" ON "publication_entries_rels" USING btree ("biographies_id");
  CREATE INDEX "publication_entries_rels_users_id_idx" ON "publication_entries_rels" USING btree ("users_id");
  CREATE INDEX "_publication_entries_v_parent_idx" ON "_publication_entries_v" USING btree ("parent_id");
  CREATE INDEX "_publication_entries_v_version_version__order_idx" ON "_publication_entries_v" USING btree ("version__order");
  CREATE INDEX "_publication_entries_v_version_version_parent_idx" ON "_publication_entries_v" USING btree ("version_parent_id");
  CREATE INDEX "_publication_entries_v_version_version_slug_idx" ON "_publication_entries_v" USING btree ("version_slug");
  CREATE INDEX "_publication_entries_v_version_version_publication_idx" ON "_publication_entries_v" USING btree ("version_publication_id");
  CREATE INDEX "_publication_entries_v_version_version_path_idx" ON "_publication_entries_v" USING btree ("version_path");
  CREATE INDEX "_publication_entries_v_version_version_series_idx" ON "_publication_entries_v" USING btree ("version_series_id");
  CREATE INDEX "_publication_entries_v_version_version_access_idx" ON "_publication_entries_v" USING btree ("version_access");
  CREATE INDEX "_publication_entries_v_version_version_updated_at_idx" ON "_publication_entries_v" USING btree ("version_updated_at");
  CREATE INDEX "_publication_entries_v_version_version_created_at_idx" ON "_publication_entries_v" USING btree ("version_created_at");
  CREATE INDEX "_publication_entries_v_created_at_idx" ON "_publication_entries_v" USING btree ("created_at");
  CREATE INDEX "_publication_entries_v_updated_at_idx" ON "_publication_entries_v" USING btree ("updated_at");
  CREATE INDEX "_publication_entries_v_published_locale_idx" ON "_publication_entries_v" USING btree ("published_locale");
  CREATE INDEX "_publication_entries_v_latest_idx" ON "_publication_entries_v" USING btree ("latest");
  CREATE INDEX "version_publication_version_path_idx" ON "_publication_entries_v" USING btree ("version_publication_id","version_path");
  CREATE INDEX "_publication_entries_v_version_version__status_idx" ON "_publication_entries_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_publication_entries_v_locales_parent_id_locale_unique" ON "_publication_entries_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_publication_entries_v_rels_order_idx" ON "_publication_entries_v_rels" USING btree ("order");
  CREATE INDEX "_publication_entries_v_rels_parent_idx" ON "_publication_entries_v_rels" USING btree ("parent_id");
  CREATE INDEX "_publication_entries_v_rels_path_idx" ON "_publication_entries_v_rels" USING btree ("path");
  CREATE INDEX "_publication_entries_v_rels_biographies_id_idx" ON "_publication_entries_v_rels" USING btree ("biographies_id");
  CREATE INDEX "_publication_entries_v_rels_users_id_idx" ON "_publication_entries_v_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "series_slug_idx" ON "series" USING btree ("slug");
  CREATE INDEX "series_updated_at_idx" ON "series" USING btree ("updated_at");
  CREATE INDEX "series_created_at_idx" ON "series" USING btree ("created_at");
  CREATE UNIQUE INDEX "series_locales_parent_id_locale_unique" ON "series_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "series_rels_order_idx" ON "series_rels" USING btree ("order");
  CREATE INDEX "series_rels_parent_idx" ON "series_rels" USING btree ("parent_id");
  CREATE INDEX "series_rels_path_idx" ON "series_rels" USING btree ("path");
  CREATE INDEX "series_rels_users_id_idx" ON "series_rels" USING btree ("users_id");
  CREATE INDEX "publication_files_publication_idx" ON "publication_files" USING btree ("publication_id");
  CREATE INDEX "publication_files_access_idx" ON "publication_files" USING btree ("access");
  CREATE INDEX "publication_files_updated_at_idx" ON "publication_files" USING btree ("updated_at");
  CREATE INDEX "publication_files_created_at_idx" ON "publication_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "publication_files_filename_idx" ON "publication_files" USING btree ("filename");
  CREATE INDEX "publication_files_original_original_filename_idx" ON "publication_files" USING btree ("original_filename");
  CREATE INDEX "publication_files_rels_order_idx" ON "publication_files_rels" USING btree ("order");
  CREATE INDEX "publication_files_rels_parent_idx" ON "publication_files_rels" USING btree ("parent_id");
  CREATE INDEX "publication_files_rels_path_idx" ON "publication_files_rels" USING btree ("path");
  CREATE INDEX "publication_files_rels_users_id_idx" ON "publication_files_rels" USING btree ("users_id");
  CREATE INDEX "locations_phones_order_idx" ON "locations_phones" USING btree ("_order");
  CREATE INDEX "locations_phones_parent_id_idx" ON "locations_phones" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "locations_phones_parent_uuid_idx" ON "locations_phones" USING btree ("_parent_id","_uuid");
  CREATE INDEX "locations_hours_days_order_idx" ON "locations_hours_days" USING btree ("order");
  CREATE INDEX "locations_hours_days_parent_idx" ON "locations_hours_days" USING btree ("parent_id");
  CREATE INDEX "locations_hours_order_idx" ON "locations_hours" USING btree ("_order");
  CREATE INDEX "locations_hours_parent_id_idx" ON "locations_hours" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "locations_hours_parent_uuid_idx" ON "locations_hours" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "locations_hours_locales_parent_id_locale_unique" ON "locations_hours_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "locations__order_idx" ON "locations" USING btree ("_order");
  CREATE UNIQUE INDEX "locations_main_key_idx" ON "locations" USING btree ("main_key");
  CREATE INDEX "locations_legal_entity_idx" ON "locations" USING btree ("legal_entity_id");
  CREATE INDEX "locations_hero_image_idx" ON "locations" USING btree ("hero_image_id");
  CREATE UNIQUE INDEX "locations_slug_idx" ON "locations" USING btree ("slug");
  CREATE INDEX "locations_waiver_idx" ON "locations" USING btree ("waiver_id");
  CREATE INDEX "locations_updated_at_idx" ON "locations" USING btree ("updated_at");
  CREATE INDEX "locations_created_at_idx" ON "locations" USING btree ("created_at");
  CREATE UNIQUE INDEX "locations_locales_parent_id_locale_unique" ON "locations_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "locations_rels_order_idx" ON "locations_rels" USING btree ("order");
  CREATE INDEX "locations_rels_parent_idx" ON "locations_rels" USING btree ("parent_id");
  CREATE INDEX "locations_rels_path_idx" ON "locations_rels" USING btree ("path");
  CREATE INDEX "locations_rels_users_id_idx" ON "locations_rels" USING btree ("users_id");
  CREATE INDEX "legal_entities_updated_at_idx" ON "legal_entities" USING btree ("updated_at");
  CREATE INDEX "legal_entities_created_at_idx" ON "legal_entities" USING btree ("created_at");
  CREATE UNIQUE INDEX "legal_entities_locales_parent_id_locale_unique" ON "legal_entities_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "legal_entities_rels_order_idx" ON "legal_entities_rels" USING btree ("order");
  CREATE INDEX "legal_entities_rels_parent_idx" ON "legal_entities_rels" USING btree ("parent_id");
  CREATE INDEX "legal_entities_rels_path_idx" ON "legal_entities_rels" USING btree ("path");
  CREATE INDEX "legal_entities_rels_users_id_idx" ON "legal_entities_rels" USING btree ("users_id");
  CREATE INDEX "activities_repeats_days_order_idx" ON "activities_repeats_days" USING btree ("order");
  CREATE INDEX "activities_repeats_days_parent_idx" ON "activities_repeats_days" USING btree ("parent_id");
  CREATE INDEX "activities_times_order_idx" ON "activities_times" USING btree ("_order");
  CREATE INDEX "activities_times_parent_id_idx" ON "activities_times" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "activities_times_parent_uuid_idx" ON "activities_times" USING btree ("_parent_id","_uuid");
  CREATE INDEX "activities_location_idx" ON "activities" USING btree ("location_id");
  CREATE INDEX "activities_updated_at_idx" ON "activities" USING btree ("updated_at");
  CREATE INDEX "activities_created_at_idx" ON "activities" USING btree ("created_at");
  CREATE UNIQUE INDEX "activities_locales_parent_id_locale_unique" ON "activities_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "activities_rels_order_idx" ON "activities_rels" USING btree ("order");
  CREATE INDEX "activities_rels_parent_idx" ON "activities_rels" USING btree ("parent_id");
  CREATE INDEX "activities_rels_path_idx" ON "activities_rels" USING btree ("path");
  CREATE INDEX "activities_rels_biographies_id_idx" ON "activities_rels" USING btree ("biographies_id");
  CREATE INDEX "activities_rels_users_id_idx" ON "activities_rels" USING btree ("users_id");
  CREATE INDEX "donations_public_id_idx" ON "donations" USING btree ("public_id");
  CREATE INDEX "donations_donor_idx" ON "donations" USING btree ("donor_id");
  CREATE INDEX "donations_email_idx" ON "donations" USING btree ("email");
  CREATE INDEX "donations_location_idx" ON "donations" USING btree ("location_id");
  CREATE INDEX "donations_receipting_entity_idx" ON "donations" USING btree ("receipting_entity_id");
  CREATE INDEX "donations_external_reference_idx" ON "donations" USING btree ("external_reference");
  CREATE UNIQUE INDEX "donations_processor_reference_idx" ON "donations" USING btree ("processor_reference");
  CREATE INDEX "donations_updated_at_idx" ON "donations" USING btree ("updated_at");
  CREATE INDEX "donations_created_at_idx" ON "donations" USING btree ("created_at");
  CREATE INDEX "donations_rels_order_idx" ON "donations_rels" USING btree ("order");
  CREATE INDEX "donations_rels_parent_idx" ON "donations_rels" USING btree ("parent_id");
  CREATE INDEX "donations_rels_path_idx" ON "donations_rels" USING btree ("path");
  CREATE INDEX "donations_rels_users_id_idx" ON "donations_rels" USING btree ("users_id");
  CREATE INDEX "_donations_v_parent_idx" ON "_donations_v" USING btree ("parent_id");
  CREATE INDEX "_donations_v_version_version_public_id_idx" ON "_donations_v" USING btree ("version_public_id");
  CREATE INDEX "_donations_v_version_version_donor_idx" ON "_donations_v" USING btree ("version_donor_id");
  CREATE INDEX "_donations_v_version_version_email_idx" ON "_donations_v" USING btree ("version_email");
  CREATE INDEX "_donations_v_version_version_location_idx" ON "_donations_v" USING btree ("version_location_id");
  CREATE INDEX "_donations_v_version_version_receipting_entity_idx" ON "_donations_v" USING btree ("version_receipting_entity_id");
  CREATE INDEX "_donations_v_version_version_external_reference_idx" ON "_donations_v" USING btree ("version_external_reference");
  CREATE INDEX "_donations_v_version_version_processor_reference_idx" ON "_donations_v" USING btree ("version_processor_reference");
  CREATE INDEX "_donations_v_version_version_updated_at_idx" ON "_donations_v" USING btree ("version_updated_at");
  CREATE INDEX "_donations_v_version_version_created_at_idx" ON "_donations_v" USING btree ("version_created_at");
  CREATE INDEX "_donations_v_created_at_idx" ON "_donations_v" USING btree ("created_at");
  CREATE INDEX "_donations_v_updated_at_idx" ON "_donations_v" USING btree ("updated_at");
  CREATE INDEX "_donations_v_rels_order_idx" ON "_donations_v_rels" USING btree ("order");
  CREATE INDEX "_donations_v_rels_parent_idx" ON "_donations_v_rels" USING btree ("parent_id");
  CREATE INDEX "_donations_v_rels_path_idx" ON "_donations_v_rels" USING btree ("path");
  CREATE INDEX "_donations_v_rels_users_id_idx" ON "_donations_v_rels" USING btree ("users_id");
  CREATE INDEX "recurring_donations_donor_idx" ON "recurring_donations" USING btree ("donor_id");
  CREATE INDEX "recurring_donations_email_idx" ON "recurring_donations" USING btree ("email");
  CREATE INDEX "recurring_donations_location_idx" ON "recurring_donations" USING btree ("location_id");
  CREATE UNIQUE INDEX "recurring_donations_processor_reference_idx" ON "recurring_donations" USING btree ("processor_reference");
  CREATE INDEX "recurring_donations_updated_at_idx" ON "recurring_donations" USING btree ("updated_at");
  CREATE INDEX "recurring_donations_created_at_idx" ON "recurring_donations" USING btree ("created_at");
  CREATE INDEX "recurring_donations_rels_order_idx" ON "recurring_donations_rels" USING btree ("order");
  CREATE INDEX "recurring_donations_rels_parent_idx" ON "recurring_donations_rels" USING btree ("parent_id");
  CREATE INDEX "recurring_donations_rels_path_idx" ON "recurring_donations_rels" USING btree ("path");
  CREATE INDEX "recurring_donations_rels_users_id_idx" ON "recurring_donations_rels" USING btree ("users_id");
  CREATE INDEX "events_sessions_order_idx" ON "events_sessions" USING btree ("_order");
  CREATE INDEX "events_sessions_parent_id_idx" ON "events_sessions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "events_sessions_parent_uuid_idx" ON "events_sessions" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "events_sessions_locales_parent_id_locale_unique" ON "events_sessions_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "events_links_order_idx" ON "events_links" USING btree ("_order");
  CREATE INDEX "events_links_parent_id_idx" ON "events_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "events_links_parent_uuid_idx" ON "events_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "events_links_locales_parent_id_locale_unique" ON "events_links_locales" USING btree ("_parent_id","_locale");
  CREATE UNIQUE INDEX "events_slug_idx" ON "events" USING btree ("slug");
  CREATE INDEX "events_location_idx" ON "events" USING btree ("location_id");
  CREATE INDEX "events_start_time_idx" ON "events" USING btree ("start_time");
  CREATE INDEX "events_end_time_idx" ON "events" USING btree ("end_time");
  CREATE INDEX "events_hero_image_idx" ON "events" USING btree ("hero_image_id");
  CREATE INDEX "events_waiver_idx" ON "events" USING btree ("waiver_id");
  CREATE INDEX "events_updated_at_idx" ON "events" USING btree ("updated_at");
  CREATE INDEX "events_created_at_idx" ON "events" USING btree ("created_at");
  CREATE INDEX "events_meta_meta_image_idx" ON "events_locales" USING btree ("meta_image_id","_locale");
  CREATE INDEX "events__status_idx" ON "events_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "events_locales_parent_id_locale_unique" ON "events_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "events_rels_order_idx" ON "events_rels" USING btree ("order");
  CREATE INDEX "events_rels_parent_idx" ON "events_rels" USING btree ("parent_id");
  CREATE INDEX "events_rels_path_idx" ON "events_rels" USING btree ("path");
  CREATE INDEX "events_rels_users_id_idx" ON "events_rels" USING btree ("users_id");
  CREATE INDEX "events_rels_stay_types_id_idx" ON "events_rels" USING btree ("stay_types_id");
  CREATE INDEX "events_rels_tags_id_idx" ON "events_rels" USING btree ("tags_id");
  CREATE INDEX "_events_v_version_sessions_order_idx" ON "_events_v_version_sessions" USING btree ("_order");
  CREATE INDEX "_events_v_version_sessions_parent_id_idx" ON "_events_v_version_sessions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_events_v_version_sessions_locales_parent_id_locale_unique" ON "_events_v_version_sessions_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_events_v_version_links_order_idx" ON "_events_v_version_links" USING btree ("_order");
  CREATE INDEX "_events_v_version_links_parent_id_idx" ON "_events_v_version_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_events_v_version_links_locales_parent_id_locale_unique" ON "_events_v_version_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_events_v_parent_idx" ON "_events_v" USING btree ("parent_id");
  CREATE INDEX "_events_v_version_version_slug_idx" ON "_events_v" USING btree ("version_slug");
  CREATE INDEX "_events_v_version_version_location_idx" ON "_events_v" USING btree ("version_location_id");
  CREATE INDEX "_events_v_version_version_start_time_idx" ON "_events_v" USING btree ("version_start_time");
  CREATE INDEX "_events_v_version_version_end_time_idx" ON "_events_v" USING btree ("version_end_time");
  CREATE INDEX "_events_v_version_version_hero_image_idx" ON "_events_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_events_v_version_version_waiver_idx" ON "_events_v" USING btree ("version_waiver_id");
  CREATE INDEX "_events_v_version_version_updated_at_idx" ON "_events_v" USING btree ("version_updated_at");
  CREATE INDEX "_events_v_version_version_created_at_idx" ON "_events_v" USING btree ("version_created_at");
  CREATE INDEX "_events_v_created_at_idx" ON "_events_v" USING btree ("created_at");
  CREATE INDEX "_events_v_updated_at_idx" ON "_events_v" USING btree ("updated_at");
  CREATE INDEX "_events_v_published_locale_idx" ON "_events_v" USING btree ("published_locale");
  CREATE INDEX "_events_v_latest_idx" ON "_events_v" USING btree ("latest");
  CREATE INDEX "_events_v_version_meta_version_meta_image_idx" ON "_events_v_locales" USING btree ("version_meta_image_id","_locale");
  CREATE INDEX "_events_v_version_version__status_idx" ON "_events_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_events_v_locales_parent_id_locale_unique" ON "_events_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_events_v_rels_order_idx" ON "_events_v_rels" USING btree ("order");
  CREATE INDEX "_events_v_rels_parent_idx" ON "_events_v_rels" USING btree ("parent_id");
  CREATE INDEX "_events_v_rels_path_idx" ON "_events_v_rels" USING btree ("path");
  CREATE INDEX "_events_v_rels_users_id_idx" ON "_events_v_rels" USING btree ("users_id");
  CREATE INDEX "_events_v_rels_stay_types_id_idx" ON "_events_v_rels" USING btree ("stay_types_id");
  CREATE INDEX "_events_v_rels_tags_id_idx" ON "_events_v_rels" USING btree ("tags_id");
  CREATE INDEX "registrations_sessions_order_idx" ON "registrations_sessions" USING btree ("_order");
  CREATE INDEX "registrations_sessions_parent_id_idx" ON "registrations_sessions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "registrations_sessions_parent_uuid_idx" ON "registrations_sessions" USING btree ("_parent_id","_uuid");
  CREATE INDEX "registrations_sessions_session_idx" ON "registrations_sessions" USING btree ("session");
  CREATE INDEX "registrations_party_order_idx" ON "registrations_party" USING btree ("_order");
  CREATE INDEX "registrations_party_parent_id_idx" ON "registrations_party" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "registrations_party_parent_uuid_idx" ON "registrations_party" USING btree ("_parent_id","_uuid");
  CREATE INDEX "registrations_party_account_idx" ON "registrations_party" USING btree ("account_id");
  CREATE INDEX "registrations_payment_entries_order_idx" ON "registrations_payment_entries" USING btree ("_order");
  CREATE INDEX "registrations_payment_entries_parent_id_idx" ON "registrations_payment_entries" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "registrations_payment_entries_parent_uuid_idx" ON "registrations_payment_entries" USING btree ("_parent_id","_uuid");
  CREATE INDEX "registrations_payment_entries_entered_by_idx" ON "registrations_payment_entries" USING btree ("entered_by_id");
  CREATE INDEX "registrations_check_ins_order_idx" ON "registrations_check_ins" USING btree ("_order");
  CREATE INDEX "registrations_check_ins_parent_id_idx" ON "registrations_check_ins" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "registrations_check_ins_parent_uuid_idx" ON "registrations_check_ins" USING btree ("_parent_id","_uuid");
  CREATE INDEX "registrations_check_ins_by_idx" ON "registrations_check_ins" USING btree ("by_id");
  CREATE INDEX "registrations_override_seats_order_idx" ON "registrations_override_seats" USING btree ("_order");
  CREATE INDEX "registrations_override_seats_parent_id_idx" ON "registrations_override_seats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "registrations_override_seats_parent_uuid_idx" ON "registrations_override_seats" USING btree ("_parent_id","_uuid");
  CREATE INDEX "registrations_event_idx" ON "registrations" USING btree ("event_id");
  CREATE INDEX "registrations_customer_idx" ON "registrations" USING btree ("customer_id");
  CREATE INDEX "registrations_booked_by_idx" ON "registrations" USING btree ("booked_by_id");
  CREATE INDEX "registrations_public_id_idx" ON "registrations" USING btree ("public_id");
  CREATE INDEX "registrations_check_in_code_idx" ON "registrations" USING btree ("check_in_code");
  CREATE INDEX "registrations_status_idx" ON "registrations" USING btree ("status");
  CREATE INDEX "registrations_start_time_idx" ON "registrations" USING btree ("start_time");
  CREATE INDEX "registrations_reservation_idx" ON "registrations" USING btree ("reservation_id");
  CREATE INDEX "registrations_payment_payment_report_idx" ON "registrations" USING btree ("payment_report_id");
  CREATE INDEX "registrations_payment_payment_checkout_id_idx" ON "registrations" USING btree ("payment_checkout_id");
  CREATE INDEX "registrations_payment_payment_payment_id_idx" ON "registrations" USING btree ("payment_payment_id");
  CREATE INDEX "registrations_waiver_waiver_accepted_by_idx" ON "registrations" USING btree ("waiver_accepted_by_id");
  CREATE INDEX "registrations_waiver_waiver_snapshot_idx" ON "registrations" USING btree ("waiver_snapshot_id");
  CREATE INDEX "registrations_vouch_vouch_by_idx" ON "registrations" USING btree ("vouch_by_id");
  CREATE INDEX "registrations_override_override_by_idx" ON "registrations" USING btree ("override_by_id");
  CREATE INDEX "registrations_updated_at_idx" ON "registrations" USING btree ("updated_at");
  CREATE INDEX "registrations_created_at_idx" ON "registrations" USING btree ("created_at");
  CREATE UNIQUE INDEX "event_customer_idx" ON "registrations" USING btree ("event_id","customer_id");
  CREATE UNIQUE INDEX "event_checkInCode_idx" ON "registrations" USING btree ("event_id","check_in_code");
  CREATE INDEX "registrations_rels_order_idx" ON "registrations_rels" USING btree ("order");
  CREATE INDEX "registrations_rels_parent_idx" ON "registrations_rels" USING btree ("parent_id");
  CREATE INDEX "registrations_rels_path_idx" ON "registrations_rels" USING btree ("path");
  CREATE INDEX "registrations_rels_users_id_idx" ON "registrations_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "waiver_snapshots_event_idx" ON "waiver_snapshots" USING btree ("event_id");
  CREATE INDEX "waiver_snapshots_document_idx" ON "waiver_snapshots" USING btree ("document_id");
  CREATE INDEX "waiver_snapshots_hash_idx" ON "waiver_snapshots" USING btree ("hash");
  CREATE INDEX "waiver_snapshots_updated_at_idx" ON "waiver_snapshots" USING btree ("updated_at");
  CREATE INDEX "waiver_snapshots_created_at_idx" ON "waiver_snapshots" USING btree ("created_at");
  CREATE INDEX "stay_types_image_idx" ON "stay_types" USING btree ("image_id");
  CREATE INDEX "stay_types_waiver_idx" ON "stay_types" USING btree ("waiver_id");
  CREATE INDEX "stay_types_updated_at_idx" ON "stay_types" USING btree ("updated_at");
  CREATE INDEX "stay_types_created_at_idx" ON "stay_types" USING btree ("created_at");
  CREATE UNIQUE INDEX "stay_types_locales_parent_id_locale_unique" ON "stay_types_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "stay_types_rels_order_idx" ON "stay_types_rels" USING btree ("order");
  CREATE INDEX "stay_types_rels_parent_idx" ON "stay_types_rels" USING btree ("parent_id");
  CREATE INDEX "stay_types_rels_path_idx" ON "stay_types_rels" USING btree ("path");
  CREATE INDEX "stay_types_rels_stay_rooms_id_idx" ON "stay_types_rels" USING btree ("stay_rooms_id");
  CREATE INDEX "stay_types_rels_users_id_idx" ON "stay_types_rels" USING btree ("users_id");
  CREATE INDEX "stay_rooms_image_idx" ON "stay_rooms" USING btree ("image_id");
  CREATE INDEX "stay_rooms_location_idx" ON "stay_rooms" USING btree ("location_id");
  CREATE INDEX "stay_rooms_updated_at_idx" ON "stay_rooms" USING btree ("updated_at");
  CREATE INDEX "stay_rooms_created_at_idx" ON "stay_rooms" USING btree ("created_at");
  CREATE UNIQUE INDEX "stay_rooms_locales_parent_id_locale_unique" ON "stay_rooms_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "stay_rooms_rels_order_idx" ON "stay_rooms_rels" USING btree ("order");
  CREATE INDEX "stay_rooms_rels_parent_idx" ON "stay_rooms_rels" USING btree ("parent_id");
  CREATE INDEX "stay_rooms_rels_path_idx" ON "stay_rooms_rels" USING btree ("path");
  CREATE INDEX "stay_rooms_rels_stay_types_id_idx" ON "stay_rooms_rels" USING btree ("stay_types_id");
  CREATE INDEX "stay_rooms_rels_users_id_idx" ON "stay_rooms_rels" USING btree ("users_id");
  CREATE INDEX "schedules_recurring_slots_order_idx" ON "schedules_recurring_slots" USING btree ("_order");
  CREATE INDEX "schedules_recurring_slots_parent_id_idx" ON "schedules_recurring_slots" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "schedules_recurring_slots_parent_uuid_idx" ON "schedules_recurring_slots" USING btree ("_parent_id","_uuid");
  CREATE INDEX "schedules_manual_slots_order_idx" ON "schedules_manual_slots" USING btree ("_order");
  CREATE INDEX "schedules_manual_slots_parent_id_idx" ON "schedules_manual_slots" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "schedules_manual_slots_parent_uuid_idx" ON "schedules_manual_slots" USING btree ("_parent_id","_uuid");
  CREATE INDEX "schedules_exceptions_order_idx" ON "schedules_exceptions" USING btree ("_order");
  CREATE INDEX "schedules_exceptions_parent_id_idx" ON "schedules_exceptions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "schedules_exceptions_parent_uuid_idx" ON "schedules_exceptions" USING btree ("_parent_id","_uuid");
  CREATE INDEX "schedules_resource_idx" ON "schedules" USING btree ("resource_id");
  CREATE INDEX "schedules_updated_at_idx" ON "schedules" USING btree ("updated_at");
  CREATE INDEX "schedules_created_at_idx" ON "schedules" USING btree ("created_at");
  CREATE INDEX "schedules_rels_order_idx" ON "schedules_rels" USING btree ("order");
  CREATE INDEX "schedules_rels_parent_idx" ON "schedules_rels" USING btree ("parent_id");
  CREATE INDEX "schedules_rels_path_idx" ON "schedules_rels" USING btree ("path");
  CREATE INDEX "schedules_rels_users_id_idx" ON "schedules_rels" USING btree ("users_id");
  CREATE INDEX "reservations_items_order_idx" ON "reservations_items" USING btree ("_order");
  CREATE INDEX "reservations_items_parent_id_idx" ON "reservations_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "reservations_items_parent_uuid_idx" ON "reservations_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "reservations_items_resource_idx" ON "reservations_items" USING btree ("resource_id");
  CREATE INDEX "reservations_items_service_idx" ON "reservations_items" USING btree ("service_id");
  CREATE INDEX "reservations_party_order_idx" ON "reservations_party" USING btree ("_order");
  CREATE INDEX "reservations_party_parent_id_idx" ON "reservations_party" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "reservations_party_parent_uuid_idx" ON "reservations_party" USING btree ("_parent_id","_uuid");
  CREATE INDEX "reservations_party_account_idx" ON "reservations_party" USING btree ("account_id");
  CREATE INDEX "reservations_payment_entries_order_idx" ON "reservations_payment_entries" USING btree ("_order");
  CREATE INDEX "reservations_payment_entries_parent_id_idx" ON "reservations_payment_entries" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "reservations_payment_entries_parent_uuid_idx" ON "reservations_payment_entries" USING btree ("_parent_id","_uuid");
  CREATE INDEX "reservations_payment_entries_entered_by_idx" ON "reservations_payment_entries" USING btree ("entered_by_id");
  CREATE INDEX "reservations_service_idx" ON "reservations" USING btree ("service_id");
  CREATE INDEX "reservations_resource_idx" ON "reservations" USING btree ("resource_id");
  CREATE INDEX "reservations_customer_idx" ON "reservations" USING btree ("customer_id");
  CREATE UNIQUE INDEX "reservations_idempotency_key_idx" ON "reservations" USING btree ("idempotency_key");
  CREATE INDEX "reservations_location_idx" ON "reservations" USING btree ("location_id");
  CREATE INDEX "reservations_booked_by_idx" ON "reservations" USING btree ("booked_by_id");
  CREATE INDEX "reservations_waiver_accepted_by_idx" ON "reservations" USING btree ("waiver_accepted_by_id");
  CREATE INDEX "reservations_coordinator_idx" ON "reservations" USING btree ("coordinator_id");
  CREATE INDEX "reservations_payment_payment_report_idx" ON "reservations" USING btree ("payment_report_id");
  CREATE INDEX "reservations_payment_payment_checkout_id_idx" ON "reservations" USING btree ("payment_checkout_id");
  CREATE INDEX "reservations_payment_payment_payment_id_idx" ON "reservations" USING btree ("payment_payment_id");
  CREATE INDEX "reservations_checked_in_at_idx" ON "reservations" USING btree ("checked_in_at");
  CREATE INDEX "reservations_checked_in_by_idx" ON "reservations" USING btree ("checked_in_by_id");
  CREATE INDEX "reservations_checked_out_at_idx" ON "reservations" USING btree ("checked_out_at");
  CREATE INDEX "reservations_checked_out_by_idx" ON "reservations" USING btree ("checked_out_by_id");
  CREATE INDEX "reservations_waiver_snapshot_idx" ON "reservations" USING btree ("waiver_snapshot_id");
  CREATE INDEX "reservations_registration_idx" ON "reservations" USING btree ("registration_id");
  CREATE INDEX "reservations_updated_at_idx" ON "reservations" USING btree ("updated_at");
  CREATE INDEX "reservations_created_at_idx" ON "reservations" USING btree ("created_at");
  CREATE INDEX "reservations_rels_order_idx" ON "reservations_rels" USING btree ("order");
  CREATE INDEX "reservations_rels_parent_idx" ON "reservations_rels" USING btree ("parent_id");
  CREATE INDEX "reservations_rels_path_idx" ON "reservations_rels" USING btree ("path");
  CREATE INDEX "reservations_rels_users_id_idx" ON "reservations_rels" USING btree ("users_id");
  CREATE INDEX "categories_parent_idx" ON "categories" USING btree ("parent_id");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE UNIQUE INDEX "categories_locales_parent_id_locale_unique" ON "categories_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "categories_rels_order_idx" ON "categories_rels" USING btree ("order");
  CREATE INDEX "categories_rels_parent_idx" ON "categories_rels" USING btree ("parent_id");
  CREATE INDEX "categories_rels_path_idx" ON "categories_rels" USING btree ("path");
  CREATE INDEX "categories_rels_users_id_idx" ON "categories_rels" USING btree ("users_id");
  CREATE INDEX "product_collections_image_idx" ON "product_collections" USING btree ("image_id");
  CREATE UNIQUE INDEX "product_collections_slug_idx" ON "product_collections" USING btree ("slug");
  CREATE INDEX "product_collections_updated_at_idx" ON "product_collections" USING btree ("updated_at");
  CREATE INDEX "product_collections_created_at_idx" ON "product_collections" USING btree ("created_at");
  CREATE UNIQUE INDEX "product_collections_locales_parent_id_locale_unique" ON "product_collections_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "product_collections_rels_order_idx" ON "product_collections_rels" USING btree ("order");
  CREATE INDEX "product_collections_rels_parent_idx" ON "product_collections_rels" USING btree ("parent_id");
  CREATE INDEX "product_collections_rels_path_idx" ON "product_collections_rels" USING btree ("path");
  CREATE INDEX "product_collections_rels_users_id_idx" ON "product_collections_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "coupons_code_idx" ON "coupons" USING btree ("code");
  CREATE INDEX "coupons_customer_idx" ON "coupons" USING btree ("customer_id");
  CREATE INDEX "coupons_updated_at_idx" ON "coupons" USING btree ("updated_at");
  CREATE INDEX "coupons_created_at_idx" ON "coupons" USING btree ("created_at");
  CREATE INDEX "coupons_rels_order_idx" ON "coupons_rels" USING btree ("order");
  CREATE INDEX "coupons_rels_parent_idx" ON "coupons_rels" USING btree ("parent_id");
  CREATE INDEX "coupons_rels_path_idx" ON "coupons_rels" USING btree ("path");
  CREATE INDEX "coupons_rels_users_id_idx" ON "coupons_rels" USING btree ("users_id");
  CREATE INDEX "variants_images_order_idx" ON "variants_images" USING btree ("_order");
  CREATE INDEX "variants_images_parent_id_idx" ON "variants_images" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "variants_images_parent_uuid_idx" ON "variants_images" USING btree ("_parent_id","_uuid");
  CREATE INDEX "variants_images_media_idx" ON "variants_images" USING btree ("media_id");
  CREATE INDEX "variants_identifiers_order_idx" ON "variants_identifiers" USING btree ("_order");
  CREATE INDEX "variants_identifiers_parent_id_idx" ON "variants_identifiers" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "variants_identifiers_parent_uuid_idx" ON "variants_identifiers" USING btree ("_parent_id","_uuid");
  CREATE INDEX "variants_inventory_by_location_order_idx" ON "variants_inventory_by_location" USING btree ("_order");
  CREATE INDEX "variants_inventory_by_location_parent_id_idx" ON "variants_inventory_by_location" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "variants_inventory_by_location_parent_uuid_idx" ON "variants_inventory_by_location" USING btree ("_parent_id","_uuid");
  CREATE INDEX "variants_inventory_by_location_location_idx" ON "variants_inventory_by_location" USING btree ("location_id");
  CREATE INDEX "variants_product_idx" ON "variants" USING btree ("product_id");
  CREATE UNIQUE INDEX "variants_sku_idx" ON "variants" USING btree ("sku");
  CREATE UNIQUE INDEX "variants_scan_code_idx" ON "variants" USING btree ("scan_code");
  CREATE INDEX "variants_updated_at_idx" ON "variants" USING btree ("updated_at");
  CREATE INDEX "variants_created_at_idx" ON "variants" USING btree ("created_at");
  CREATE INDEX "variants_deleted_at_idx" ON "variants" USING btree ("deleted_at");
  CREATE INDEX "variants__status_idx" ON "variants_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "variants_locales_parent_id_locale_unique" ON "variants_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "variants_rels_order_idx" ON "variants_rels" USING btree ("order");
  CREATE INDEX "variants_rels_parent_idx" ON "variants_rels" USING btree ("parent_id");
  CREATE INDEX "variants_rels_path_idx" ON "variants_rels" USING btree ("path");
  CREATE INDEX "variants_rels_variant_options_id_idx" ON "variants_rels" USING btree ("variant_options_id");
  CREATE INDEX "_variants_v_version_images_order_idx" ON "_variants_v_version_images" USING btree ("_order");
  CREATE INDEX "_variants_v_version_images_parent_id_idx" ON "_variants_v_version_images" USING btree ("_parent_id");
  CREATE INDEX "_variants_v_version_images_media_idx" ON "_variants_v_version_images" USING btree ("media_id");
  CREATE INDEX "_variants_v_version_identifiers_order_idx" ON "_variants_v_version_identifiers" USING btree ("_order");
  CREATE INDEX "_variants_v_version_identifiers_parent_id_idx" ON "_variants_v_version_identifiers" USING btree ("_parent_id");
  CREATE INDEX "_variants_v_version_inventory_by_location_order_idx" ON "_variants_v_version_inventory_by_location" USING btree ("_order");
  CREATE INDEX "_variants_v_version_inventory_by_location_parent_id_idx" ON "_variants_v_version_inventory_by_location" USING btree ("_parent_id");
  CREATE INDEX "_variants_v_version_inventory_by_location_location_idx" ON "_variants_v_version_inventory_by_location" USING btree ("location_id");
  CREATE INDEX "_variants_v_parent_idx" ON "_variants_v" USING btree ("parent_id");
  CREATE INDEX "_variants_v_version_version_product_idx" ON "_variants_v" USING btree ("version_product_id");
  CREATE INDEX "_variants_v_version_version_sku_idx" ON "_variants_v" USING btree ("version_sku");
  CREATE INDEX "_variants_v_version_version_scan_code_idx" ON "_variants_v" USING btree ("version_scan_code");
  CREATE INDEX "_variants_v_version_version_updated_at_idx" ON "_variants_v" USING btree ("version_updated_at");
  CREATE INDEX "_variants_v_version_version_created_at_idx" ON "_variants_v" USING btree ("version_created_at");
  CREATE INDEX "_variants_v_version_version_deleted_at_idx" ON "_variants_v" USING btree ("version_deleted_at");
  CREATE INDEX "_variants_v_created_at_idx" ON "_variants_v" USING btree ("created_at");
  CREATE INDEX "_variants_v_updated_at_idx" ON "_variants_v" USING btree ("updated_at");
  CREATE INDEX "_variants_v_published_locale_idx" ON "_variants_v" USING btree ("published_locale");
  CREATE INDEX "_variants_v_latest_idx" ON "_variants_v" USING btree ("latest");
  CREATE INDEX "_variants_v_autosave_idx" ON "_variants_v" USING btree ("autosave");
  CREATE INDEX "_variants_v_version_version__status_idx" ON "_variants_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_variants_v_locales_parent_id_locale_unique" ON "_variants_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_variants_v_rels_order_idx" ON "_variants_v_rels" USING btree ("order");
  CREATE INDEX "_variants_v_rels_parent_idx" ON "_variants_v_rels" USING btree ("parent_id");
  CREATE INDEX "_variants_v_rels_path_idx" ON "_variants_v_rels" USING btree ("path");
  CREATE INDEX "_variants_v_rels_variant_options_id_idx" ON "_variants_v_rels" USING btree ("variant_options_id");
  CREATE INDEX "variant_types_updated_at_idx" ON "variant_types" USING btree ("updated_at");
  CREATE INDEX "variant_types_created_at_idx" ON "variant_types" USING btree ("created_at");
  CREATE INDEX "variant_types_deleted_at_idx" ON "variant_types" USING btree ("deleted_at");
  CREATE INDEX "variant_options__variantoptions_options_order_idx" ON "variant_options" USING btree ("_variantoptions_options_order");
  CREATE INDEX "variant_options_variant_type_idx" ON "variant_options" USING btree ("variant_type_id");
  CREATE INDEX "variant_options_updated_at_idx" ON "variant_options" USING btree ("updated_at");
  CREATE INDEX "variant_options_created_at_idx" ON "variant_options" USING btree ("created_at");
  CREATE INDEX "variant_options_deleted_at_idx" ON "variant_options" USING btree ("deleted_at");
  CREATE INDEX "products_images_order_idx" ON "products_images" USING btree ("_order");
  CREATE INDEX "products_images_parent_id_idx" ON "products_images" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_images_parent_uuid_idx" ON "products_images" USING btree ("_parent_id","_uuid");
  CREATE INDEX "products_images_media_idx" ON "products_images" USING btree ("media_id");
  CREATE INDEX "products_identifiers_order_idx" ON "products_identifiers" USING btree ("_order");
  CREATE INDEX "products_identifiers_parent_id_idx" ON "products_identifiers" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_identifiers_parent_uuid_idx" ON "products_identifiers" USING btree ("_parent_id","_uuid");
  CREATE INDEX "products_bundle_items_order_idx" ON "products_bundle_items" USING btree ("_order");
  CREATE INDEX "products_bundle_items_parent_id_idx" ON "products_bundle_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_bundle_items_parent_uuid_idx" ON "products_bundle_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "products_bundle_items_product_idx" ON "products_bundle_items" USING btree ("product_id");
  CREATE INDEX "products_inventory_by_location_order_idx" ON "products_inventory_by_location" USING btree ("_order");
  CREATE INDEX "products_inventory_by_location_parent_id_idx" ON "products_inventory_by_location" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "products_inventory_by_location_parent_uuid_idx" ON "products_inventory_by_location" USING btree ("_parent_id","_uuid");
  CREATE INDEX "products_inventory_by_location_location_idx" ON "products_inventory_by_location" USING btree ("location_id");
  CREATE UNIQUE INDEX "products_slug_idx" ON "products" USING btree ("slug");
  CREATE UNIQUE INDEX "products_sku_idx" ON "products" USING btree ("sku");
  CREATE UNIQUE INDEX "products_scan_code_idx" ON "products" USING btree ("scan_code");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE INDEX "products_deleted_at_idx" ON "products" USING btree ("deleted_at");
  CREATE INDEX "products_title_idx" ON "products_locales" USING btree ("title","_locale");
  CREATE INDEX "products_meta_meta_image_idx" ON "products_locales" USING btree ("meta_image_id","_locale");
  CREATE INDEX "products__status_idx" ON "products_locales" USING btree ("_status","_locale");
  CREATE UNIQUE INDEX "products_locales_parent_id_locale_unique" ON "products_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_categories_id_idx" ON "products_rels" USING btree ("categories_id");
  CREATE INDEX "products_rels_product_collections_id_idx" ON "products_rels" USING btree ("product_collections_id");
  CREATE INDEX "products_rels_variant_types_id_idx" ON "products_rels" USING btree ("variant_types_id");
  CREATE INDEX "_products_v_version_images_order_idx" ON "_products_v_version_images" USING btree ("_order");
  CREATE INDEX "_products_v_version_images_parent_id_idx" ON "_products_v_version_images" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_images_media_idx" ON "_products_v_version_images" USING btree ("media_id");
  CREATE INDEX "_products_v_version_identifiers_order_idx" ON "_products_v_version_identifiers" USING btree ("_order");
  CREATE INDEX "_products_v_version_identifiers_parent_id_idx" ON "_products_v_version_identifiers" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_bundle_items_order_idx" ON "_products_v_version_bundle_items" USING btree ("_order");
  CREATE INDEX "_products_v_version_bundle_items_parent_id_idx" ON "_products_v_version_bundle_items" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_bundle_items_product_idx" ON "_products_v_version_bundle_items" USING btree ("product_id");
  CREATE INDEX "_products_v_version_inventory_by_location_order_idx" ON "_products_v_version_inventory_by_location" USING btree ("_order");
  CREATE INDEX "_products_v_version_inventory_by_location_parent_id_idx" ON "_products_v_version_inventory_by_location" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_inventory_by_location_location_idx" ON "_products_v_version_inventory_by_location" USING btree ("location_id");
  CREATE INDEX "_products_v_parent_idx" ON "_products_v" USING btree ("parent_id");
  CREATE INDEX "_products_v_version_version_slug_idx" ON "_products_v" USING btree ("version_slug");
  CREATE INDEX "_products_v_version_version_sku_idx" ON "_products_v" USING btree ("version_sku");
  CREATE INDEX "_products_v_version_version_scan_code_idx" ON "_products_v" USING btree ("version_scan_code");
  CREATE INDEX "_products_v_version_version_updated_at_idx" ON "_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_products_v_version_version_created_at_idx" ON "_products_v" USING btree ("version_created_at");
  CREATE INDEX "_products_v_version_version_deleted_at_idx" ON "_products_v" USING btree ("version_deleted_at");
  CREATE INDEX "_products_v_created_at_idx" ON "_products_v" USING btree ("created_at");
  CREATE INDEX "_products_v_updated_at_idx" ON "_products_v" USING btree ("updated_at");
  CREATE INDEX "_products_v_published_locale_idx" ON "_products_v" USING btree ("published_locale");
  CREATE INDEX "_products_v_latest_idx" ON "_products_v" USING btree ("latest");
  CREATE INDEX "_products_v_autosave_idx" ON "_products_v" USING btree ("autosave");
  CREATE INDEX "_products_v_version_version_title_idx" ON "_products_v_locales" USING btree ("version_title","_locale");
  CREATE INDEX "_products_v_version_meta_version_meta_image_idx" ON "_products_v_locales" USING btree ("version_meta_image_id","_locale");
  CREATE INDEX "_products_v_version_version__status_idx" ON "_products_v_locales" USING btree ("version__status","_locale");
  CREATE UNIQUE INDEX "_products_v_locales_parent_id_locale_unique" ON "_products_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_products_v_rels_order_idx" ON "_products_v_rels" USING btree ("order");
  CREATE INDEX "_products_v_rels_parent_idx" ON "_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_products_v_rels_path_idx" ON "_products_v_rels" USING btree ("path");
  CREATE INDEX "_products_v_rels_categories_id_idx" ON "_products_v_rels" USING btree ("categories_id");
  CREATE INDEX "_products_v_rels_product_collections_id_idx" ON "_products_v_rels" USING btree ("product_collections_id");
  CREATE INDEX "_products_v_rels_variant_types_id_idx" ON "_products_v_rels" USING btree ("variant_types_id");
  CREATE INDEX "carts_items_order_idx" ON "carts_items" USING btree ("_order");
  CREATE INDEX "carts_items_parent_id_idx" ON "carts_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "carts_items_parent_uuid_idx" ON "carts_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "carts_items_product_idx" ON "carts_items" USING btree ("product_id");
  CREATE INDEX "carts_items_variant_idx" ON "carts_items" USING btree ("variant_id");
  CREATE INDEX "carts_secret_idx" ON "carts" USING btree ("secret");
  CREATE INDEX "carts_customer_idx" ON "carts" USING btree ("customer_id");
  CREATE INDEX "carts_updated_at_idx" ON "carts" USING btree ("updated_at");
  CREATE INDEX "carts_created_at_idx" ON "carts" USING btree ("created_at");
  CREATE INDEX "orders_items_order_idx" ON "orders_items" USING btree ("_order");
  CREATE INDEX "orders_items_parent_id_idx" ON "orders_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_items_parent_uuid_idx" ON "orders_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "orders_items_product_idx" ON "orders_items" USING btree ("product_id");
  CREATE INDEX "orders_items_variant_idx" ON "orders_items" USING btree ("variant_id");
  CREATE INDEX "orders_lines_discounts_order_idx" ON "orders_lines_discounts" USING btree ("_order");
  CREATE INDEX "orders_lines_discounts_parent_id_idx" ON "orders_lines_discounts" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_lines_discounts_parent_uuid_idx" ON "orders_lines_discounts" USING btree ("_parent_id","_uuid");
  CREATE INDEX "orders_lines_discounts_coupon_idx" ON "orders_lines_discounts" USING btree ("coupon_id");
  CREATE INDEX "orders_payment_entries_order_idx" ON "orders_payment_entries" USING btree ("_order");
  CREATE INDEX "orders_payment_entries_parent_id_idx" ON "orders_payment_entries" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_payment_entries_parent_uuid_idx" ON "orders_payment_entries" USING btree ("_parent_id","_uuid");
  CREATE INDEX "orders_payment_entries_entered_by_idx" ON "orders_payment_entries" USING btree ("entered_by_id");
  CREATE INDEX "orders_stock_taken_order_idx" ON "orders_stock_taken" USING btree ("_order");
  CREATE INDEX "orders_stock_taken_parent_id_idx" ON "orders_stock_taken" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_stock_taken_parent_uuid_idx" ON "orders_stock_taken" USING btree ("_parent_id","_uuid");
  CREATE INDEX "orders_stock_taken_product_idx" ON "orders_stock_taken" USING btree ("product_id");
  CREATE INDEX "orders_stock_taken_variant_idx" ON "orders_stock_taken" USING btree ("variant_id");
  CREATE INDEX "orders_stock_taken_location_idx" ON "orders_stock_taken" USING btree ("location_id");
  CREATE INDEX "orders_customer_idx" ON "orders" USING btree ("customer_id");
  CREATE INDEX "orders_payment_payment_report_idx" ON "orders" USING btree ("payment_report_id");
  CREATE INDEX "orders_pickup_location_idx" ON "orders" USING btree ("pickup_location_id");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  CREATE INDEX "orders_rels_order_idx" ON "orders_rels" USING btree ("order");
  CREATE INDEX "orders_rels_parent_idx" ON "orders_rels" USING btree ("parent_id");
  CREATE INDEX "orders_rels_path_idx" ON "orders_rels" USING btree ("path");
  CREATE INDEX "orders_rels_transactions_id_idx" ON "orders_rels" USING btree ("transactions_id");
  CREATE INDEX "transactions_items_order_idx" ON "transactions_items" USING btree ("_order");
  CREATE INDEX "transactions_items_parent_id_idx" ON "transactions_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "transactions_items_parent_uuid_idx" ON "transactions_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "transactions_items_product_idx" ON "transactions_items" USING btree ("product_id");
  CREATE INDEX "transactions_items_variant_idx" ON "transactions_items" USING btree ("variant_id");
  CREATE INDEX "transactions_lines_discounts_order_idx" ON "transactions_lines_discounts" USING btree ("_order");
  CREATE INDEX "transactions_lines_discounts_parent_id_idx" ON "transactions_lines_discounts" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "transactions_lines_discounts_parent_uuid_idx" ON "transactions_lines_discounts" USING btree ("_parent_id","_uuid");
  CREATE INDEX "transactions_lines_discounts_coupon_idx" ON "transactions_lines_discounts" USING btree ("coupon_id");
  CREATE UNIQUE INDEX "transactions_stripe_stripe_payment_intent_i_d_idx" ON "transactions" USING btree ("stripe_payment_intent_i_d");
  CREATE INDEX "transactions_stripe_stripe_checkout_session_i_d_idx" ON "transactions" USING btree ("stripe_checkout_session_i_d");
  CREATE INDEX "transactions_customer_idx" ON "transactions" USING btree ("customer_id");
  CREATE INDEX "transactions_order_idx" ON "transactions" USING btree ("order_id");
  CREATE INDEX "transactions_cart_idx" ON "transactions" USING btree ("cart_id");
  CREATE INDEX "transactions_pickup_location_idx" ON "transactions" USING btree ("pickup_location_id");
  CREATE INDEX "transactions_updated_at_idx" ON "transactions" USING btree ("updated_at");
  CREATE INDEX "transactions_created_at_idx" ON "transactions" USING btree ("created_at");
  CREATE INDEX "issues_updated_at_idx" ON "issues" USING btree ("updated_at");
  CREATE INDEX "issues_created_at_idx" ON "issues" USING btree ("created_at");
  CREATE INDEX "issues_deleted_at_idx" ON "issues" USING btree ("deleted_at");
  CREATE INDEX "issues_rels_order_idx" ON "issues_rels" USING btree ("order");
  CREATE INDEX "issues_rels_parent_idx" ON "issues_rels" USING btree ("parent_id");
  CREATE INDEX "issues_rels_path_idx" ON "issues_rels" USING btree ("path");
  CREATE INDEX "issues_rels_posts_id_idx" ON "issues_rels" USING btree ("posts_id");
  CREATE INDEX "issues_rels_events_id_idx" ON "issues_rels" USING btree ("events_id");
  CREATE INDEX "issues_rels_tags_id_idx" ON "issues_rels" USING btree ("tags_id");
  CREATE INDEX "issues_rels_users_id_idx" ON "issues_rels" USING btree ("users_id");
  CREATE INDEX "subscribers_subscriptions_order_idx" ON "subscribers_subscriptions" USING btree ("_order");
  CREATE INDEX "subscribers_subscriptions_parent_id_idx" ON "subscribers_subscriptions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "subscribers_subscriptions_parent_uuid_idx" ON "subscribers_subscriptions" USING btree ("_parent_id","_uuid");
  CREATE INDEX "subscribers_subscriptions_tag_idx" ON "subscribers_subscriptions" USING btree ("tag_id");
  CREATE UNIQUE INDEX "subscribers_email_idx" ON "subscribers" USING btree ("email");
  CREATE INDEX "subscribers_account_idx" ON "subscribers" USING btree ("account_id");
  CREATE INDEX "subscribers_confirmation_token_hash_idx" ON "subscribers" USING btree ("confirmation_token_hash");
  CREATE INDEX "subscribers_updated_at_idx" ON "subscribers" USING btree ("updated_at");
  CREATE INDEX "subscribers_created_at_idx" ON "subscribers" USING btree ("created_at");
  CREATE INDEX "subscribers_rels_order_idx" ON "subscribers_rels" USING btree ("order");
  CREATE INDEX "subscribers_rels_parent_idx" ON "subscribers_rels" USING btree ("parent_id");
  CREATE INDEX "subscribers_rels_path_idx" ON "subscribers_rels" USING btree ("path");
  CREATE INDEX "subscribers_rels_users_id_idx" ON "subscribers_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "suppressions_email_idx" ON "suppressions" USING btree ("email");
  CREATE INDEX "suppressions_updated_at_idx" ON "suppressions" USING btree ("updated_at");
  CREATE INDEX "suppressions_created_at_idx" ON "suppressions" USING btree ("created_at");
  CREATE INDEX "suppressions_rels_order_idx" ON "suppressions_rels" USING btree ("order");
  CREATE INDEX "suppressions_rels_parent_idx" ON "suppressions_rels" USING btree ("parent_id");
  CREATE INDEX "suppressions_rels_path_idx" ON "suppressions_rels" USING btree ("path");
  CREATE INDEX "suppressions_rels_users_id_idx" ON "suppressions_rels" USING btree ("users_id");
  CREATE INDEX "search_tags_order_idx" ON "search_tags" USING btree ("_order");
  CREATE INDEX "search_tags_parent_id_idx" ON "search_tags" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "search_tags_parent_uuid_idx" ON "search_tags" USING btree ("_parent_id","_locale","_uuid");
  CREATE INDEX "search_tags_locale_idx" ON "search_tags" USING btree ("_locale");
  CREATE INDEX "search_slug_idx" ON "search" USING btree ("slug");
  CREATE INDEX "search_access_idx" ON "search" USING btree ("access");
  CREATE INDEX "search_updated_at_idx" ON "search" USING btree ("updated_at");
  CREATE INDEX "search_created_at_idx" ON "search" USING btree ("created_at");
  CREATE INDEX "search_meta_meta_image_idx" ON "search_locales" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "search_locales_parent_id_locale_unique" ON "search_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "search_rels_order_idx" ON "search_rels" USING btree ("order");
  CREATE INDEX "search_rels_parent_idx" ON "search_rels" USING btree ("parent_id");
  CREATE INDEX "search_rels_path_idx" ON "search_rels" USING btree ("path");
  CREATE INDEX "search_rels_events_id_idx" ON "search_rels" USING btree ("events_id");
  CREATE INDEX "search_rels_products_id_idx" ON "search_rels" USING btree ("products_id");
  CREATE INDEX "search_rels_pages_id_idx" ON "search_rels" USING btree ("pages_id");
  CREATE INDEX "search_rels_posts_id_idx" ON "search_rels" USING btree ("posts_id");
  CREATE INDEX "search_rels_legal_documents_id_idx" ON "search_rels" USING btree ("legal_documents_id");
  CREATE INDEX "search_rels_albums_id_idx" ON "search_rels" USING btree ("albums_id");
  CREATE INDEX "search_rels_publications_id_idx" ON "search_rels" USING btree ("publications_id");
  CREATE INDEX "search_rels_publication_entries_id_idx" ON "search_rels" USING btree ("publication_entries_id");
  CREATE INDEX "search_rels_locations_id_idx" ON "search_rels" USING btree ("locations_id");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "payload_jobs_log_parent_uuid_idx" ON "payload_jobs_log" USING btree ("_parent_id","_uuid");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_until_idx" ON "payload_jobs" USING btree ("processing_until");
  CREATE INDEX "payload_jobs_concurrency_key_idx" ON "payload_jobs" USING btree ("concurrency_key");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_media_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("media_folders_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_pending_email_links_id_idx" ON "payload_locked_documents_rels" USING btree ("pending_email_links_id");
  CREATE INDEX "payload_locked_documents_rels_user_documents_id_idx" ON "payload_locked_documents_rels" USING btree ("user_documents_id");
  CREATE INDEX "payload_locked_documents_rels_user_journal_id_idx" ON "payload_locked_documents_rels" USING btree ("user_journal_id");
  CREATE INDEX "payload_locked_documents_rels_user_merge_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("user_merge_requests_id");
  CREATE INDEX "payload_locked_documents_rels_user_notes_id_idx" ON "payload_locked_documents_rels" USING btree ("user_notes_id");
  CREATE INDEX "payload_locked_documents_rels_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("sessions_id");
  CREATE INDEX "payload_locked_documents_rels_accounts_id_idx" ON "payload_locked_documents_rels" USING btree ("accounts_id");
  CREATE INDEX "payload_locked_documents_rels_verifications_id_idx" ON "payload_locked_documents_rels" USING btree ("verifications_id");
  CREATE INDEX "payload_locked_documents_rels_passkeys_id_idx" ON "payload_locked_documents_rels" USING btree ("passkeys_id");
  CREATE INDEX "payload_locked_documents_rels_two_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("two_factors_id");
  CREATE INDEX "payload_locked_documents_rels_rate_limits_id_idx" ON "payload_locked_documents_rels" USING btree ("rate_limits_id");
  CREATE INDEX "payload_locked_documents_rels_incoming_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("incoming_payments_id");
  CREATE INDEX "payload_locked_documents_rels_payer_pairings_id_idx" ON "payload_locked_documents_rels" USING btree ("payer_pairings_id");
  CREATE INDEX "payload_locked_documents_rels_payment_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("payment_reports_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("posts_id");
  CREATE INDEX "payload_locked_documents_rels_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("tags_id");
  CREATE INDEX "payload_locked_documents_rels_legal_documents_id_idx" ON "payload_locked_documents_rels" USING btree ("legal_documents_id");
  CREATE INDEX "payload_locked_documents_rels_albums_id_idx" ON "payload_locked_documents_rels" USING btree ("albums_id");
  CREATE INDEX "payload_locked_documents_rels_album_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("album_photos_id");
  CREATE INDEX "payload_locked_documents_rels_biographies_id_idx" ON "payload_locked_documents_rels" USING btree ("biographies_id");
  CREATE INDEX "payload_locked_documents_rels_places_id_idx" ON "payload_locked_documents_rels" USING btree ("places_id");
  CREATE INDEX "payload_locked_documents_rels_facilities_id_idx" ON "payload_locked_documents_rels" USING btree ("facilities_id");
  CREATE INDEX "payload_locked_documents_rels_timeline_entries_id_idx" ON "payload_locked_documents_rels" USING btree ("timeline_entries_id");
  CREATE INDEX "payload_locked_documents_rels_quotes_id_idx" ON "payload_locked_documents_rels" USING btree ("quotes_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_locked_documents_rels_forms_id_idx" ON "payload_locked_documents_rels" USING btree ("forms_id");
  CREATE INDEX "payload_locked_documents_rels_form_submissions_id_idx" ON "payload_locked_documents_rels" USING btree ("form_submissions_id");
  CREATE INDEX "payload_locked_documents_rels_publications_id_idx" ON "payload_locked_documents_rels" USING btree ("publications_id");
  CREATE INDEX "payload_locked_documents_rels_publication_entries_id_idx" ON "payload_locked_documents_rels" USING btree ("publication_entries_id");
  CREATE INDEX "payload_locked_documents_rels_series_id_idx" ON "payload_locked_documents_rels" USING btree ("series_id");
  CREATE INDEX "payload_locked_documents_rels_publication_files_id_idx" ON "payload_locked_documents_rels" USING btree ("publication_files_id");
  CREATE INDEX "payload_locked_documents_rels_locations_id_idx" ON "payload_locked_documents_rels" USING btree ("locations_id");
  CREATE INDEX "payload_locked_documents_rels_legal_entities_id_idx" ON "payload_locked_documents_rels" USING btree ("legal_entities_id");
  CREATE INDEX "payload_locked_documents_rels_activities_id_idx" ON "payload_locked_documents_rels" USING btree ("activities_id");
  CREATE INDEX "payload_locked_documents_rels_donations_id_idx" ON "payload_locked_documents_rels" USING btree ("donations_id");
  CREATE INDEX "payload_locked_documents_rels_recurring_donations_id_idx" ON "payload_locked_documents_rels" USING btree ("recurring_donations_id");
  CREATE INDEX "payload_locked_documents_rels_events_id_idx" ON "payload_locked_documents_rels" USING btree ("events_id");
  CREATE INDEX "payload_locked_documents_rels_registrations_id_idx" ON "payload_locked_documents_rels" USING btree ("registrations_id");
  CREATE INDEX "payload_locked_documents_rels_waiver_snapshots_id_idx" ON "payload_locked_documents_rels" USING btree ("waiver_snapshots_id");
  CREATE INDEX "payload_locked_documents_rels_stay_types_id_idx" ON "payload_locked_documents_rels" USING btree ("stay_types_id");
  CREATE INDEX "payload_locked_documents_rels_stay_rooms_id_idx" ON "payload_locked_documents_rels" USING btree ("stay_rooms_id");
  CREATE INDEX "payload_locked_documents_rels_schedules_id_idx" ON "payload_locked_documents_rels" USING btree ("schedules_id");
  CREATE INDEX "payload_locked_documents_rels_reservations_id_idx" ON "payload_locked_documents_rels" USING btree ("reservations_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_product_collections_id_idx" ON "payload_locked_documents_rels" USING btree ("product_collections_id");
  CREATE INDEX "payload_locked_documents_rels_coupons_id_idx" ON "payload_locked_documents_rels" USING btree ("coupons_id");
  CREATE INDEX "payload_locked_documents_rels_variants_id_idx" ON "payload_locked_documents_rels" USING btree ("variants_id");
  CREATE INDEX "payload_locked_documents_rels_variant_types_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_types_id");
  CREATE INDEX "payload_locked_documents_rels_variant_options_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_options_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_carts_id_idx" ON "payload_locked_documents_rels" USING btree ("carts_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");
  CREATE INDEX "payload_locked_documents_rels_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("transactions_id");
  CREATE INDEX "payload_locked_documents_rels_issues_id_idx" ON "payload_locked_documents_rels" USING btree ("issues_id");
  CREATE INDEX "payload_locked_documents_rels_subscribers_id_idx" ON "payload_locked_documents_rels" USING btree ("subscribers_id");
  CREATE INDEX "payload_locked_documents_rels_suppressions_id_idx" ON "payload_locked_documents_rels" USING btree ("suppressions_id");
  CREATE INDEX "payload_locked_documents_rels_search_id_idx" ON "payload_locked_documents_rels" USING btree ("search_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "meta_default_og_image_idx" ON "meta" USING btree ("default_og_image_id");
  CREATE UNIQUE INDEX "meta_locales_parent_id_locale_unique" ON "meta_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "meta_rels_order_idx" ON "meta_rels" USING btree ("order");
  CREATE INDEX "meta_rels_parent_idx" ON "meta_rels" USING btree ("parent_id");
  CREATE INDEX "meta_rels_path_idx" ON "meta_rels" USING btree ("path");
  CREATE INDEX "meta_rels_users_id_idx" ON "meta_rels" USING btree ("users_id");
  CREATE INDEX "_meta_v_version_version_default_og_image_idx" ON "_meta_v" USING btree ("version_default_og_image_id");
  CREATE INDEX "_meta_v_created_at_idx" ON "_meta_v" USING btree ("created_at");
  CREATE INDEX "_meta_v_updated_at_idx" ON "_meta_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_meta_v_locales_parent_id_locale_unique" ON "_meta_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_meta_v_rels_order_idx" ON "_meta_v_rels" USING btree ("order");
  CREATE INDEX "_meta_v_rels_parent_idx" ON "_meta_v_rels" USING btree ("parent_id");
  CREATE INDEX "_meta_v_rels_path_idx" ON "_meta_v_rels" USING btree ("path");
  CREATE INDEX "_meta_v_rels_users_id_idx" ON "_meta_v_rels" USING btree ("users_id");
  CREATE INDEX "payment_instructions_methods_offered_for_order_idx" ON "payment_instructions_methods_offered_for" USING btree ("order");
  CREATE INDEX "payment_instructions_methods_offered_for_parent_idx" ON "payment_instructions_methods_offered_for" USING btree ("parent_id");
  CREATE INDEX "payment_instructions_methods_order_idx" ON "payment_instructions_methods" USING btree ("_order");
  CREATE INDEX "payment_instructions_methods_parent_id_idx" ON "payment_instructions_methods" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "payment_instructions_methods_parent_uuid_idx" ON "payment_instructions_methods" USING btree ("_parent_id","_uuid");
  CREATE INDEX "payment_instructions_methods_qr_idx" ON "payment_instructions_methods" USING btree ("qr_id");
  CREATE UNIQUE INDEX "payment_instructions_methods_locales_parent_id_locale_unique" ON "payment_instructions_methods_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "payment_instructions_giving_ways_order_idx" ON "payment_instructions_giving_ways" USING btree ("_order");
  CREATE INDEX "payment_instructions_giving_ways_parent_id_idx" ON "payment_instructions_giving_ways" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "payment_instructions_giving_ways_parent_uuid_idx" ON "payment_instructions_giving_ways" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "payment_instructions_giving_ways_locales_parent_id_locale_un" ON "payment_instructions_giving_ways_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "payment_instructions_paypal_links_order_idx" ON "payment_instructions_paypal_links" USING btree ("_order");
  CREATE INDEX "payment_instructions_paypal_links_parent_id_idx" ON "payment_instructions_paypal_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "payment_instructions_paypal_links_parent_uuid_idx" ON "payment_instructions_paypal_links" USING btree ("_parent_id","_uuid");
  CREATE INDEX "payment_instructions_paypal_links_location_idx" ON "payment_instructions_paypal_links" USING btree ("location_id");
  CREATE UNIQUE INDEX "payment_instructions_locales_parent_id_locale_unique" ON "payment_instructions_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "payment_instructions_rels_order_idx" ON "payment_instructions_rels" USING btree ("order");
  CREATE INDEX "payment_instructions_rels_parent_idx" ON "payment_instructions_rels" USING btree ("parent_id");
  CREATE INDEX "payment_instructions_rels_path_idx" ON "payment_instructions_rels" USING btree ("path");
  CREATE INDEX "payment_instructions_rels_users_id_idx" ON "payment_instructions_rels" USING btree ("users_id");
  CREATE INDEX "_payment_instructions_v_version_methods_offered_for_order_idx" ON "_payment_instructions_v_version_methods_offered_for" USING btree ("order");
  CREATE INDEX "_payment_instructions_v_version_methods_offered_for_parent_idx" ON "_payment_instructions_v_version_methods_offered_for" USING btree ("parent_id");
  CREATE INDEX "_payment_instructions_v_version_methods_order_idx" ON "_payment_instructions_v_version_methods" USING btree ("_order");
  CREATE INDEX "_payment_instructions_v_version_methods_parent_id_idx" ON "_payment_instructions_v_version_methods" USING btree ("_parent_id");
  CREATE INDEX "_payment_instructions_v_version_methods_qr_idx" ON "_payment_instructions_v_version_methods" USING btree ("qr_id");
  CREATE UNIQUE INDEX "_payment_instructions_v_version_methods_locales_parent_id_lo" ON "_payment_instructions_v_version_methods_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_payment_instructions_v_version_giving_ways_order_idx" ON "_payment_instructions_v_version_giving_ways" USING btree ("_order");
  CREATE INDEX "_payment_instructions_v_version_giving_ways_parent_id_idx" ON "_payment_instructions_v_version_giving_ways" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_payment_instructions_v_version_giving_ways_locales_parent_i" ON "_payment_instructions_v_version_giving_ways_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_payment_instructions_paypal_links_v_order_idx" ON "_payment_instructions_paypal_links_v" USING btree ("_order");
  CREATE INDEX "_payment_instructions_paypal_links_v_parent_id_idx" ON "_payment_instructions_paypal_links_v" USING btree ("_parent_id");
  CREATE INDEX "_payment_instructions_paypal_links_v_location_idx" ON "_payment_instructions_paypal_links_v" USING btree ("location_id");
  CREATE INDEX "_payment_instructions_v_created_at_idx" ON "_payment_instructions_v" USING btree ("created_at");
  CREATE INDEX "_payment_instructions_v_updated_at_idx" ON "_payment_instructions_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_payment_instructions_v_locales_parent_id_locale_unique" ON "_payment_instructions_v_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "_payment_instructions_v_rels_order_idx" ON "_payment_instructions_v_rels" USING btree ("order");
  CREATE INDEX "_payment_instructions_v_rels_parent_idx" ON "_payment_instructions_v_rels" USING btree ("parent_id");
  CREATE INDEX "_payment_instructions_v_rels_path_idx" ON "_payment_instructions_v_rels" USING btree ("path");
  CREATE INDEX "_payment_instructions_v_rels_users_id_idx" ON "_payment_instructions_v_rels" USING btree ("users_id");
  CREATE INDEX "header_nav_items_panel_groups_items_order_idx" ON "header_nav_items_panel_groups_items" USING btree ("_order");
  CREATE INDEX "header_nav_items_panel_groups_items_parent_id_idx" ON "header_nav_items_panel_groups_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_nav_items_panel_groups_items_parent_uuid_idx" ON "header_nav_items_panel_groups_items" USING btree ("_parent_id","_uuid");
  CREATE INDEX "header_nav_items_panel_groups_items_icon_media_idx" ON "header_nav_items_panel_groups_items" USING btree ("icon_media_id");
  CREATE UNIQUE INDEX "header_nav_items_panel_groups_items_locales_parent_id_locale" ON "header_nav_items_panel_groups_items_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_nav_items_panel_groups_order_idx" ON "header_nav_items_panel_groups" USING btree ("_order");
  CREATE INDEX "header_nav_items_panel_groups_parent_id_idx" ON "header_nav_items_panel_groups" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_nav_items_panel_groups_parent_uuid_idx" ON "header_nav_items_panel_groups" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "header_nav_items_panel_groups_locales_parent_id_locale_uniqu" ON "header_nav_items_panel_groups_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_blocks_nav_promo_order_idx" ON "header_blocks_nav_promo" USING btree ("_order");
  CREATE INDEX "header_blocks_nav_promo_parent_id_idx" ON "header_blocks_nav_promo" USING btree ("_parent_id");
  CREATE INDEX "header_blocks_nav_promo_path_idx" ON "header_blocks_nav_promo" USING btree ("_path");
  CREATE INDEX "header_blocks_nav_promo_image_idx" ON "header_blocks_nav_promo" USING btree ("image_id");
  CREATE UNIQUE INDEX "header_blocks_nav_promo_locales_parent_id_locale_unique" ON "header_blocks_nav_promo_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_blocks_listing_filters_posts_kind_order_idx" ON "header_blocks_listing_filters_posts_kind" USING btree ("order");
  CREATE INDEX "header_blocks_listing_filters_posts_kind_parent_idx" ON "header_blocks_listing_filters_posts_kind" USING btree ("parent_id");
  CREATE INDEX "header_blocks_listing_filters_places_kind_order_idx" ON "header_blocks_listing_filters_places_kind" USING btree ("order");
  CREATE INDEX "header_blocks_listing_filters_places_kind_parent_idx" ON "header_blocks_listing_filters_places_kind" USING btree ("parent_id");
  CREATE INDEX "header_blocks_listing_filters_facilities_kind_order_idx" ON "header_blocks_listing_filters_facilities_kind" USING btree ("order");
  CREATE INDEX "header_blocks_listing_filters_facilities_kind_parent_idx" ON "header_blocks_listing_filters_facilities_kind" USING btree ("parent_id");
  CREATE INDEX "header_blocks_listing_order_idx" ON "header_blocks_listing" USING btree ("_order");
  CREATE INDEX "header_blocks_listing_parent_id_idx" ON "header_blocks_listing" USING btree ("_parent_id");
  CREATE INDEX "header_blocks_listing_path_idx" ON "header_blocks_listing" USING btree ("_path");
  CREATE INDEX "header_blocks_listing_filters_pages_filters_pages_parent_idx" ON "header_blocks_listing" USING btree ("filters_pages_parent_id");
  CREATE INDEX "header_blocks_listing_filters_posts_filters_posts_event_idx" ON "header_blocks_listing" USING btree ("filters_posts_event_id");
  CREATE INDEX "header_blocks_listing_filters_places_filters_places_pare_idx" ON "header_blocks_listing" USING btree ("filters_places_parent_id");
  CREATE INDEX "header_blocks_listing_filters_facilities_filters_facilit_idx" ON "header_blocks_listing" USING btree ("filters_facilities_parent_id");
  CREATE INDEX "header_blocks_listing_filters_timeline_entries_filters_t_idx" ON "header_blocks_listing" USING btree ("filters_timeline_entries_place_id");
  CREATE INDEX "header_blocks_listing_filters_albums_filters_albums_even_idx" ON "header_blocks_listing" USING btree ("filters_albums_event_id");
  CREATE INDEX "header_blocks_listing_filters_album_photos_filters_album_idx" ON "header_blocks_listing" USING btree ("filters_album_photos_album_id");
  CREATE UNIQUE INDEX "header_blocks_listing_locales_parent_id_locale_unique" ON "header_blocks_listing_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_nav_items_order_idx" ON "header_nav_items" USING btree ("_order");
  CREATE INDEX "header_nav_items_parent_id_idx" ON "header_nav_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_nav_items_parent_uuid_idx" ON "header_nav_items" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "header_nav_items_locales_parent_id_locale_unique" ON "header_nav_items_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_ctas_order_idx" ON "header_ctas" USING btree ("_order");
  CREATE INDEX "header_ctas_parent_id_idx" ON "header_ctas" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_ctas_parent_uuid_idx" ON "header_ctas" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "header_ctas_locales_parent_id_locale_unique" ON "header_ctas_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_notifications_order_idx" ON "header_notifications" USING btree ("_order");
  CREATE INDEX "header_notifications_parent_id_idx" ON "header_notifications" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_notifications_parent_uuid_idx" ON "header_notifications" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "header_notifications_locales_parent_id_locale_unique" ON "header_notifications_locales" USING btree ("_parent_id","_locale");
  CREATE UNIQUE INDEX "header_locales_parent_id_locale_unique" ON "header_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "header_rels_order_idx" ON "header_rels" USING btree ("order");
  CREATE INDEX "header_rels_parent_idx" ON "header_rels" USING btree ("parent_id");
  CREATE INDEX "header_rels_path_idx" ON "header_rels" USING btree ("path");
  CREATE INDEX "header_rels_pages_id_idx" ON "header_rels" USING btree ("pages_id");
  CREATE INDEX "header_rels_posts_id_idx" ON "header_rels" USING btree ("posts_id");
  CREATE INDEX "header_rels_albums_id_idx" ON "header_rels" USING btree ("albums_id");
  CREATE INDEX "header_rels_publications_id_idx" ON "header_rels" USING btree ("publications_id");
  CREATE INDEX "header_rels_events_id_idx" ON "header_rels" USING btree ("events_id");
  CREATE INDEX "header_rels_locations_id_idx" ON "header_rels" USING btree ("locations_id");
  CREATE INDEX "header_rels_tags_id_idx" ON "header_rels" USING btree ("tags_id");
  CREATE INDEX "header_rels_biographies_id_idx" ON "header_rels" USING btree ("biographies_id");
  CREATE INDEX "header_rels_places_id_idx" ON "header_rels" USING btree ("places_id");
  CREATE INDEX "header_rels_facilities_id_idx" ON "header_rels" USING btree ("facilities_id");
  CREATE INDEX "header_rels_timeline_entries_id_idx" ON "header_rels" USING btree ("timeline_entries_id");
  CREATE INDEX "header_rels_quotes_id_idx" ON "header_rels" USING btree ("quotes_id");
  CREATE INDEX "header_rels_album_photos_id_idx" ON "header_rels" USING btree ("album_photos_id");
  CREATE INDEX "header_rels_activities_id_idx" ON "header_rels" USING btree ("activities_id");
  CREATE INDEX "header_rels_users_id_idx" ON "header_rels" USING btree ("users_id");
  CREATE INDEX "footer_content_columns_order_idx" ON "footer_content_columns" USING btree ("_order");
  CREATE INDEX "footer_content_columns_parent_id_idx" ON "footer_content_columns" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_content_columns_parent_uuid_idx" ON "footer_content_columns" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "footer_content_columns_locales_parent_id_locale_unique" ON "footer_content_columns_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "footer_navigation_groups_navigation_links_order_idx" ON "footer_navigation_groups_navigation_links" USING btree ("_order");
  CREATE INDEX "footer_navigation_groups_navigation_links_parent_id_idx" ON "footer_navigation_groups_navigation_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_navigation_groups_navigation_links_parent_uuid_idx" ON "footer_navigation_groups_navigation_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "footer_navigation_groups_navigation_links_locales_parent_id_" ON "footer_navigation_groups_navigation_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "footer_navigation_groups_order_idx" ON "footer_navigation_groups" USING btree ("_order");
  CREATE INDEX "footer_navigation_groups_parent_id_idx" ON "footer_navigation_groups" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_navigation_groups_parent_uuid_idx" ON "footer_navigation_groups" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "footer_navigation_groups_locales_parent_id_locale_unique" ON "footer_navigation_groups_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "footer_utility_links_order_idx" ON "footer_utility_links" USING btree ("_order");
  CREATE INDEX "footer_utility_links_parent_id_idx" ON "footer_utility_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_utility_links_parent_uuid_idx" ON "footer_utility_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "footer_utility_links_locales_parent_id_locale_unique" ON "footer_utility_links_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "footer_social_links_order_idx" ON "footer_social_links" USING btree ("_order");
  CREATE INDEX "footer_social_links_parent_id_idx" ON "footer_social_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_social_links_parent_uuid_idx" ON "footer_social_links" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "footer_social_links_locales_parent_id_locale_unique" ON "footer_social_links_locales" USING btree ("_parent_id","_locale");
  CREATE UNIQUE INDEX "footer_locales_parent_id_locale_unique" ON "footer_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "footer_rels_order_idx" ON "footer_rels" USING btree ("order");
  CREATE INDEX "footer_rels_parent_idx" ON "footer_rels" USING btree ("parent_id");
  CREATE INDEX "footer_rels_path_idx" ON "footer_rels" USING btree ("path");
  CREATE INDEX "footer_rels_pages_id_idx" ON "footer_rels" USING btree ("pages_id");
  CREATE INDEX "footer_rels_posts_id_idx" ON "footer_rels" USING btree ("posts_id");
  CREATE INDEX "footer_rels_albums_id_idx" ON "footer_rels" USING btree ("albums_id");
  CREATE INDEX "footer_rels_publications_id_idx" ON "footer_rels" USING btree ("publications_id");
  CREATE INDEX "footer_rels_events_id_idx" ON "footer_rels" USING btree ("events_id");
  CREATE INDEX "footer_rels_users_id_idx" ON "footer_rels" USING btree ("users_id");
  CREATE INDEX "store_settings_volume_tiers_order_idx" ON "store_settings_volume_tiers" USING btree ("_order");
  CREATE INDEX "store_settings_volume_tiers_parent_id_idx" ON "store_settings_volume_tiers" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "store_settings_volume_tiers_parent_uuid_idx" ON "store_settings_volume_tiers" USING btree ("_parent_id","_uuid");
  CREATE INDEX "store_settings_shipping_rates_countries_order_idx" ON "store_settings_shipping_rates_countries" USING btree ("order");
  CREATE INDEX "store_settings_shipping_rates_countries_parent_idx" ON "store_settings_shipping_rates_countries" USING btree ("parent_id");
  CREATE INDEX "store_settings_shipping_rates_bands_order_idx" ON "store_settings_shipping_rates_bands" USING btree ("_order");
  CREATE INDEX "store_settings_shipping_rates_bands_parent_id_idx" ON "store_settings_shipping_rates_bands" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "store_settings_shipping_rates_bands_parent_uuid_idx" ON "store_settings_shipping_rates_bands" USING btree ("_parent_id","_uuid");
  CREATE INDEX "store_settings_shipping_rates_order_idx" ON "store_settings_shipping_rates" USING btree ("_order");
  CREATE INDEX "store_settings_shipping_rates_parent_id_idx" ON "store_settings_shipping_rates" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "store_settings_shipping_rates_parent_uuid_idx" ON "store_settings_shipping_rates" USING btree ("_parent_id","_uuid");
  CREATE UNIQUE INDEX "store_settings_shipping_rates_locales_parent_id_locale_uniqu" ON "store_settings_shipping_rates_locales" USING btree ("_parent_id","_locale");
  CREATE INDEX "store_settings_tax_rates_order_idx" ON "store_settings_tax_rates" USING btree ("_order");
  CREATE INDEX "store_settings_tax_rates_parent_id_idx" ON "store_settings_tax_rates" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "store_settings_tax_rates_parent_uuid_idx" ON "store_settings_tax_rates" USING btree ("_parent_id","_uuid");
  CREATE INDEX "store_settings_rels_order_idx" ON "store_settings_rels" USING btree ("order");
  CREATE INDEX "store_settings_rels_parent_idx" ON "store_settings_rels" USING btree ("parent_id");
  CREATE INDEX "store_settings_rels_path_idx" ON "store_settings_rels" USING btree ("path");
  CREATE INDEX "store_settings_rels_users_id_idx" ON "store_settings_rels" USING btree ("users_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "media" CASCADE;
  DROP TABLE "media_locales" CASCADE;
  DROP TABLE "media_texts" CASCADE;
  DROP TABLE "media_rels" CASCADE;
  DROP TABLE "media_folders" CASCADE;
  DROP TABLE "media_folders_rels" CASCADE;
  DROP TABLE "users_grants" CASCADE;
  DROP TABLE "users_relationships" CASCADE;
  DROP TABLE "users_relationship_invitations" CASCADE;
  DROP TABLE "users_emails" CASCADE;
  DROP TABLE "users_addresses" CASCADE;
  DROP TABLE "users_phones" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "users_rels" CASCADE;
  DROP TABLE "pending_email_links" CASCADE;
  DROP TABLE "user_documents" CASCADE;
  DROP TABLE "user_documents_rels" CASCADE;
  DROP TABLE "user_journal" CASCADE;
  DROP TABLE "user_journal_rels" CASCADE;
  DROP TABLE "user_merge_requests" CASCADE;
  DROP TABLE "user_merge_requests_rels" CASCADE;
  DROP TABLE "user_notes" CASCADE;
  DROP TABLE "user_notes_rels" CASCADE;
  DROP TABLE "sessions" CASCADE;
  DROP TABLE "accounts" CASCADE;
  DROP TABLE "verifications" CASCADE;
  DROP TABLE "passkeys" CASCADE;
  DROP TABLE "two_factors" CASCADE;
  DROP TABLE "rate_limits" CASCADE;
  DROP TABLE "incoming_payments_reverses" CASCADE;
  DROP TABLE "incoming_payments_allocations" CASCADE;
  DROP TABLE "incoming_payments" CASCADE;
  DROP TABLE "incoming_payments_rels" CASCADE;
  DROP TABLE "payer_pairings" CASCADE;
  DROP TABLE "payer_pairings_rels" CASCADE;
  DROP TABLE "payment_reports" CASCADE;
  DROP TABLE "payment_reports_rels" CASCADE;
  DROP TABLE "pages_hero_links" CASCADE;
  DROP TABLE "pages_hero_links_locales" CASCADE;
  DROP TABLE "pages_blocks_cta_links" CASCADE;
  DROP TABLE "pages_blocks_cta_links_locales" CASCADE;
  DROP TABLE "pages_blocks_cta" CASCADE;
  DROP TABLE "pages_blocks_cta_locales" CASCADE;
  DROP TABLE "pages_blocks_content_columns" CASCADE;
  DROP TABLE "pages_blocks_content_columns_locales" CASCADE;
  DROP TABLE "pages_blocks_content" CASCADE;
  DROP TABLE "pages_blocks_media_block" CASCADE;
  DROP TABLE "pages_blocks_quote" CASCADE;
  DROP TABLE "pages_blocks_quote_locales" CASCADE;
  DROP TABLE "pages_blocks_person_facts" CASCADE;
  DROP TABLE "pages_blocks_gallery_pictures" CASCADE;
  DROP TABLE "pages_blocks_gallery_pictures_locales" CASCADE;
  DROP TABLE "pages_blocks_gallery" CASCADE;
  DROP TABLE "pages_blocks_video_embed" CASCADE;
  DROP TABLE "pages_blocks_video_embed_locales" CASCADE;
  DROP TABLE "pages_blocks_documents_items" CASCADE;
  DROP TABLE "pages_blocks_documents_items_locales" CASCADE;
  DROP TABLE "pages_blocks_documents" CASCADE;
  DROP TABLE "pages_blocks_documents_locales" CASCADE;
  DROP TABLE "pages_blocks_form_block" CASCADE;
  DROP TABLE "pages_blocks_form_block_locales" CASCADE;
  DROP TABLE "pages_blocks_listing_filters_posts_kind" CASCADE;
  DROP TABLE "pages_blocks_listing_filters_places_kind" CASCADE;
  DROP TABLE "pages_blocks_listing_filters_facilities_kind" CASCADE;
  DROP TABLE "pages_blocks_listing" CASCADE;
  DROP TABLE "pages_blocks_listing_locales" CASCADE;
  DROP TABLE "pages_blocks_location_header" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_locales" CASCADE;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_version_hero_links" CASCADE;
  DROP TABLE "_pages_v_version_hero_links_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_cta_links" CASCADE;
  DROP TABLE "_pages_v_blocks_cta_links_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_cta" CASCADE;
  DROP TABLE "_pages_v_blocks_cta_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_content_columns" CASCADE;
  DROP TABLE "_pages_v_blocks_content_columns_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_content" CASCADE;
  DROP TABLE "_pages_v_blocks_media_block" CASCADE;
  DROP TABLE "_pages_v_blocks_quote" CASCADE;
  DROP TABLE "_pages_v_blocks_quote_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_person_facts" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery_pictures" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery_pictures_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_gallery" CASCADE;
  DROP TABLE "_pages_v_blocks_video_embed" CASCADE;
  DROP TABLE "_pages_v_blocks_video_embed_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_documents_items" CASCADE;
  DROP TABLE "_pages_v_blocks_documents_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_documents" CASCADE;
  DROP TABLE "_pages_v_blocks_documents_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_form_block" CASCADE;
  DROP TABLE "_pages_v_blocks_form_block_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_listing_filters_posts_kind" CASCADE;
  DROP TABLE "_pages_v_blocks_listing_filters_places_kind" CASCADE;
  DROP TABLE "_pages_v_blocks_listing_filters_facilities_kind" CASCADE;
  DROP TABLE "_pages_v_blocks_listing" CASCADE;
  DROP TABLE "_pages_v_blocks_listing_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_location_header" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_locales" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "posts_printed_byline" CASCADE;
  DROP TABLE "posts_printed_byline_locales" CASCADE;
  DROP TABLE "posts" CASCADE;
  DROP TABLE "posts_locales" CASCADE;
  DROP TABLE "posts_rels" CASCADE;
  DROP TABLE "_posts_v_version_printed_byline" CASCADE;
  DROP TABLE "_posts_v_version_printed_byline_locales" CASCADE;
  DROP TABLE "_posts_v" CASCADE;
  DROP TABLE "_posts_v_locales" CASCADE;
  DROP TABLE "_posts_v_rels" CASCADE;
  DROP TABLE "tags" CASCADE;
  DROP TABLE "tags_locales" CASCADE;
  DROP TABLE "tags_rels" CASCADE;
  DROP TABLE "legal_documents" CASCADE;
  DROP TABLE "legal_documents_locales" CASCADE;
  DROP TABLE "legal_documents_rels" CASCADE;
  DROP TABLE "_legal_documents_v" CASCADE;
  DROP TABLE "_legal_documents_v_locales" CASCADE;
  DROP TABLE "_legal_documents_v_rels" CASCADE;
  DROP TABLE "albums" CASCADE;
  DROP TABLE "albums_locales" CASCADE;
  DROP TABLE "albums_rels" CASCADE;
  DROP TABLE "_albums_v" CASCADE;
  DROP TABLE "_albums_v_locales" CASCADE;
  DROP TABLE "_albums_v_rels" CASCADE;
  DROP TABLE "album_photos" CASCADE;
  DROP TABLE "album_photos_locales" CASCADE;
  DROP TABLE "album_photos_texts" CASCADE;
  DROP TABLE "album_photos_rels" CASCADE;
  DROP TABLE "biographies" CASCADE;
  DROP TABLE "biographies_locales" CASCADE;
  DROP TABLE "biographies_rels" CASCADE;
  DROP TABLE "_biographies_v" CASCADE;
  DROP TABLE "_biographies_v_locales" CASCADE;
  DROP TABLE "_biographies_v_rels" CASCADE;
  DROP TABLE "places" CASCADE;
  DROP TABLE "places_locales" CASCADE;
  DROP TABLE "places_rels" CASCADE;
  DROP TABLE "_places_v" CASCADE;
  DROP TABLE "_places_v_locales" CASCADE;
  DROP TABLE "_places_v_rels" CASCADE;
  DROP TABLE "facilities_hours_days" CASCADE;
  DROP TABLE "facilities_hours" CASCADE;
  DROP TABLE "facilities_hours_locales" CASCADE;
  DROP TABLE "facilities" CASCADE;
  DROP TABLE "facilities_locales" CASCADE;
  DROP TABLE "facilities_rels" CASCADE;
  DROP TABLE "_facilities_v_version_hours_days" CASCADE;
  DROP TABLE "_facilities_v_version_hours" CASCADE;
  DROP TABLE "_facilities_v_version_hours_locales" CASCADE;
  DROP TABLE "_facilities_v" CASCADE;
  DROP TABLE "_facilities_v_locales" CASCADE;
  DROP TABLE "_facilities_v_rels" CASCADE;
  DROP TABLE "timeline_entries" CASCADE;
  DROP TABLE "timeline_entries_locales" CASCADE;
  DROP TABLE "timeline_entries_rels" CASCADE;
  DROP TABLE "_timeline_entries_v" CASCADE;
  DROP TABLE "_timeline_entries_v_locales" CASCADE;
  DROP TABLE "_timeline_entries_v_rels" CASCADE;
  DROP TABLE "quotes" CASCADE;
  DROP TABLE "quotes_locales" CASCADE;
  DROP TABLE "quotes_rels" CASCADE;
  DROP TABLE "_quotes_v" CASCADE;
  DROP TABLE "_quotes_v_locales" CASCADE;
  DROP TABLE "_quotes_v_rels" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TABLE "redirects_rels" CASCADE;
  DROP TABLE "forms_blocks_checkbox" CASCADE;
  DROP TABLE "forms_blocks_checkbox_locales" CASCADE;
  DROP TABLE "forms_blocks_country" CASCADE;
  DROP TABLE "forms_blocks_country_locales" CASCADE;
  DROP TABLE "forms_blocks_email" CASCADE;
  DROP TABLE "forms_blocks_email_locales" CASCADE;
  DROP TABLE "forms_blocks_message" CASCADE;
  DROP TABLE "forms_blocks_message_locales" CASCADE;
  DROP TABLE "forms_blocks_number" CASCADE;
  DROP TABLE "forms_blocks_number_locales" CASCADE;
  DROP TABLE "forms_blocks_select_options" CASCADE;
  DROP TABLE "forms_blocks_select_options_locales" CASCADE;
  DROP TABLE "forms_blocks_select" CASCADE;
  DROP TABLE "forms_blocks_select_locales" CASCADE;
  DROP TABLE "forms_blocks_state" CASCADE;
  DROP TABLE "forms_blocks_state_locales" CASCADE;
  DROP TABLE "forms_blocks_text" CASCADE;
  DROP TABLE "forms_blocks_text_locales" CASCADE;
  DROP TABLE "forms_blocks_textarea" CASCADE;
  DROP TABLE "forms_blocks_textarea_locales" CASCADE;
  DROP TABLE "forms_emails" CASCADE;
  DROP TABLE "forms_emails_locales" CASCADE;
  DROP TABLE "forms_routes_to" CASCADE;
  DROP TABLE "forms_routes" CASCADE;
  DROP TABLE "forms" CASCADE;
  DROP TABLE "forms_locales" CASCADE;
  DROP TABLE "forms_rels" CASCADE;
  DROP TABLE "form_submissions_submission_data" CASCADE;
  DROP TABLE "form_submissions" CASCADE;
  DROP TABLE "form_submissions_rels" CASCADE;
  DROP TABLE "publications" CASCADE;
  DROP TABLE "publications_locales" CASCADE;
  DROP TABLE "publications_rels" CASCADE;
  DROP TABLE "_publications_v" CASCADE;
  DROP TABLE "_publications_v_locales" CASCADE;
  DROP TABLE "_publications_v_rels" CASCADE;
  DROP TABLE "publication_entries" CASCADE;
  DROP TABLE "publication_entries_locales" CASCADE;
  DROP TABLE "publication_entries_rels" CASCADE;
  DROP TABLE "_publication_entries_v" CASCADE;
  DROP TABLE "_publication_entries_v_locales" CASCADE;
  DROP TABLE "_publication_entries_v_rels" CASCADE;
  DROP TABLE "series" CASCADE;
  DROP TABLE "series_locales" CASCADE;
  DROP TABLE "series_rels" CASCADE;
  DROP TABLE "publication_files" CASCADE;
  DROP TABLE "publication_files_rels" CASCADE;
  DROP TABLE "locations_phones" CASCADE;
  DROP TABLE "locations_hours_days" CASCADE;
  DROP TABLE "locations_hours" CASCADE;
  DROP TABLE "locations_hours_locales" CASCADE;
  DROP TABLE "locations" CASCADE;
  DROP TABLE "locations_locales" CASCADE;
  DROP TABLE "locations_rels" CASCADE;
  DROP TABLE "legal_entities" CASCADE;
  DROP TABLE "legal_entities_locales" CASCADE;
  DROP TABLE "legal_entities_rels" CASCADE;
  DROP TABLE "activities_repeats_days" CASCADE;
  DROP TABLE "activities_times" CASCADE;
  DROP TABLE "activities" CASCADE;
  DROP TABLE "activities_locales" CASCADE;
  DROP TABLE "activities_rels" CASCADE;
  DROP TABLE "donations" CASCADE;
  DROP TABLE "donations_rels" CASCADE;
  DROP TABLE "_donations_v" CASCADE;
  DROP TABLE "_donations_v_rels" CASCADE;
  DROP TABLE "recurring_donations" CASCADE;
  DROP TABLE "recurring_donations_rels" CASCADE;
  DROP TABLE "events_sessions" CASCADE;
  DROP TABLE "events_sessions_locales" CASCADE;
  DROP TABLE "events_links" CASCADE;
  DROP TABLE "events_links_locales" CASCADE;
  DROP TABLE "events" CASCADE;
  DROP TABLE "events_locales" CASCADE;
  DROP TABLE "events_rels" CASCADE;
  DROP TABLE "_events_v_version_sessions" CASCADE;
  DROP TABLE "_events_v_version_sessions_locales" CASCADE;
  DROP TABLE "_events_v_version_links" CASCADE;
  DROP TABLE "_events_v_version_links_locales" CASCADE;
  DROP TABLE "_events_v" CASCADE;
  DROP TABLE "_events_v_locales" CASCADE;
  DROP TABLE "_events_v_rels" CASCADE;
  DROP TABLE "registrations_sessions" CASCADE;
  DROP TABLE "registrations_party" CASCADE;
  DROP TABLE "registrations_payment_entries" CASCADE;
  DROP TABLE "registrations_check_ins" CASCADE;
  DROP TABLE "registrations_override_seats" CASCADE;
  DROP TABLE "registrations" CASCADE;
  DROP TABLE "registrations_rels" CASCADE;
  DROP TABLE "waiver_snapshots" CASCADE;
  DROP TABLE "stay_types" CASCADE;
  DROP TABLE "stay_types_locales" CASCADE;
  DROP TABLE "stay_types_rels" CASCADE;
  DROP TABLE "stay_rooms" CASCADE;
  DROP TABLE "stay_rooms_locales" CASCADE;
  DROP TABLE "stay_rooms_rels" CASCADE;
  DROP TABLE "schedules_recurring_slots" CASCADE;
  DROP TABLE "schedules_manual_slots" CASCADE;
  DROP TABLE "schedules_exceptions" CASCADE;
  DROP TABLE "schedules" CASCADE;
  DROP TABLE "schedules_rels" CASCADE;
  DROP TABLE "reservations_items" CASCADE;
  DROP TABLE "reservations_party" CASCADE;
  DROP TABLE "reservations_payment_entries" CASCADE;
  DROP TABLE "reservations" CASCADE;
  DROP TABLE "reservations_rels" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "categories_locales" CASCADE;
  DROP TABLE "categories_rels" CASCADE;
  DROP TABLE "product_collections" CASCADE;
  DROP TABLE "product_collections_locales" CASCADE;
  DROP TABLE "product_collections_rels" CASCADE;
  DROP TABLE "coupons" CASCADE;
  DROP TABLE "coupons_rels" CASCADE;
  DROP TABLE "variants_images" CASCADE;
  DROP TABLE "variants_identifiers" CASCADE;
  DROP TABLE "variants_inventory_by_location" CASCADE;
  DROP TABLE "variants" CASCADE;
  DROP TABLE "variants_locales" CASCADE;
  DROP TABLE "variants_rels" CASCADE;
  DROP TABLE "_variants_v_version_images" CASCADE;
  DROP TABLE "_variants_v_version_identifiers" CASCADE;
  DROP TABLE "_variants_v_version_inventory_by_location" CASCADE;
  DROP TABLE "_variants_v" CASCADE;
  DROP TABLE "_variants_v_locales" CASCADE;
  DROP TABLE "_variants_v_rels" CASCADE;
  DROP TABLE "variant_types" CASCADE;
  DROP TABLE "variant_options" CASCADE;
  DROP TABLE "products_images" CASCADE;
  DROP TABLE "products_identifiers" CASCADE;
  DROP TABLE "products_bundle_items" CASCADE;
  DROP TABLE "products_inventory_by_location" CASCADE;
  DROP TABLE "products" CASCADE;
  DROP TABLE "products_locales" CASCADE;
  DROP TABLE "products_rels" CASCADE;
  DROP TABLE "_products_v_version_images" CASCADE;
  DROP TABLE "_products_v_version_identifiers" CASCADE;
  DROP TABLE "_products_v_version_bundle_items" CASCADE;
  DROP TABLE "_products_v_version_inventory_by_location" CASCADE;
  DROP TABLE "_products_v" CASCADE;
  DROP TABLE "_products_v_locales" CASCADE;
  DROP TABLE "_products_v_rels" CASCADE;
  DROP TABLE "carts_items" CASCADE;
  DROP TABLE "carts" CASCADE;
  DROP TABLE "orders_items" CASCADE;
  DROP TABLE "orders_lines_discounts" CASCADE;
  DROP TABLE "orders_payment_entries" CASCADE;
  DROP TABLE "orders_stock_taken" CASCADE;
  DROP TABLE "orders" CASCADE;
  DROP TABLE "orders_rels" CASCADE;
  DROP TABLE "transactions_items" CASCADE;
  DROP TABLE "transactions_lines_discounts" CASCADE;
  DROP TABLE "transactions" CASCADE;
  DROP TABLE "issues" CASCADE;
  DROP TABLE "issues_rels" CASCADE;
  DROP TABLE "subscribers_subscriptions" CASCADE;
  DROP TABLE "subscribers" CASCADE;
  DROP TABLE "subscribers_rels" CASCADE;
  DROP TABLE "suppressions" CASCADE;
  DROP TABLE "suppressions_rels" CASCADE;
  DROP TABLE "search_tags" CASCADE;
  DROP TABLE "search" CASCADE;
  DROP TABLE "search_locales" CASCADE;
  DROP TABLE "search_rels" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "meta" CASCADE;
  DROP TABLE "meta_locales" CASCADE;
  DROP TABLE "meta_rels" CASCADE;
  DROP TABLE "_meta_v" CASCADE;
  DROP TABLE "_meta_v_locales" CASCADE;
  DROP TABLE "_meta_v_rels" CASCADE;
  DROP TABLE "payment_instructions_methods_offered_for" CASCADE;
  DROP TABLE "payment_instructions_methods" CASCADE;
  DROP TABLE "payment_instructions_methods_locales" CASCADE;
  DROP TABLE "payment_instructions_giving_ways" CASCADE;
  DROP TABLE "payment_instructions_giving_ways_locales" CASCADE;
  DROP TABLE "payment_instructions_paypal_links" CASCADE;
  DROP TABLE "payment_instructions" CASCADE;
  DROP TABLE "payment_instructions_locales" CASCADE;
  DROP TABLE "payment_instructions_rels" CASCADE;
  DROP TABLE "_payment_instructions_v_version_methods_offered_for" CASCADE;
  DROP TABLE "_payment_instructions_v_version_methods" CASCADE;
  DROP TABLE "_payment_instructions_v_version_methods_locales" CASCADE;
  DROP TABLE "_payment_instructions_v_version_giving_ways" CASCADE;
  DROP TABLE "_payment_instructions_v_version_giving_ways_locales" CASCADE;
  DROP TABLE "_payment_instructions_paypal_links_v" CASCADE;
  DROP TABLE "_payment_instructions_v" CASCADE;
  DROP TABLE "_payment_instructions_v_locales" CASCADE;
  DROP TABLE "_payment_instructions_v_rels" CASCADE;
  DROP TABLE "header_nav_items_panel_groups_items" CASCADE;
  DROP TABLE "header_nav_items_panel_groups_items_locales" CASCADE;
  DROP TABLE "header_nav_items_panel_groups" CASCADE;
  DROP TABLE "header_nav_items_panel_groups_locales" CASCADE;
  DROP TABLE "header_blocks_nav_promo" CASCADE;
  DROP TABLE "header_blocks_nav_promo_locales" CASCADE;
  DROP TABLE "header_blocks_listing_filters_posts_kind" CASCADE;
  DROP TABLE "header_blocks_listing_filters_places_kind" CASCADE;
  DROP TABLE "header_blocks_listing_filters_facilities_kind" CASCADE;
  DROP TABLE "header_blocks_listing" CASCADE;
  DROP TABLE "header_blocks_listing_locales" CASCADE;
  DROP TABLE "header_nav_items" CASCADE;
  DROP TABLE "header_nav_items_locales" CASCADE;
  DROP TABLE "header_ctas" CASCADE;
  DROP TABLE "header_ctas_locales" CASCADE;
  DROP TABLE "header_notifications" CASCADE;
  DROP TABLE "header_notifications_locales" CASCADE;
  DROP TABLE "header" CASCADE;
  DROP TABLE "header_locales" CASCADE;
  DROP TABLE "header_rels" CASCADE;
  DROP TABLE "footer_content_columns" CASCADE;
  DROP TABLE "footer_content_columns_locales" CASCADE;
  DROP TABLE "footer_navigation_groups_navigation_links" CASCADE;
  DROP TABLE "footer_navigation_groups_navigation_links_locales" CASCADE;
  DROP TABLE "footer_navigation_groups" CASCADE;
  DROP TABLE "footer_navigation_groups_locales" CASCADE;
  DROP TABLE "footer_utility_links" CASCADE;
  DROP TABLE "footer_utility_links_locales" CASCADE;
  DROP TABLE "footer_social_links" CASCADE;
  DROP TABLE "footer_social_links_locales" CASCADE;
  DROP TABLE "footer" CASCADE;
  DROP TABLE "footer_locales" CASCADE;
  DROP TABLE "footer_rels" CASCADE;
  DROP TABLE "store_settings_volume_tiers" CASCADE;
  DROP TABLE "store_settings_shipping_rates_countries" CASCADE;
  DROP TABLE "store_settings_shipping_rates_bands" CASCADE;
  DROP TABLE "store_settings_shipping_rates" CASCADE;
  DROP TABLE "store_settings_shipping_rates_locales" CASCADE;
  DROP TABLE "store_settings_tax_rates" CASCADE;
  DROP TABLE "store_settings" CASCADE;
  DROP TABLE "store_settings_rels" CASCADE;
  DROP TABLE "payload_jobs_stats" CASCADE;
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum_users_relationships_type";
  DROP TYPE "public"."enum_users_relationship_invitations_type";
  DROP TYPE "public"."enum_users_emails_provider";
  DROP TYPE "public"."enum_users_addresses_country";
  DROP TYPE "public"."enum_users_preferred_locale";
  DROP TYPE "public"."enum_users_timezone";
  DROP TYPE "public"."enum_users_locale_reset_from";
  DROP TYPE "public"."enum_users_two_factor_otp_channel";
  DROP TYPE "public"."enum_users_theme";
  DROP TYPE "public"."enum_users_honorific_prefix";
  DROP TYPE "public"."enum_users_honorific_suffix";
  DROP TYPE "public"."enum_users_pronouns";
  DROP TYPE "public"."enum_users_gender";
  DROP TYPE "public"."enum_user_documents_category";
  DROP TYPE "public"."enum_user_journal_event";
  DROP TYPE "public"."enum_user_merge_requests_status";
  DROP TYPE "public"."enum_incoming_payments_allocations_kind";
  DROP TYPE "public"."enum_incoming_payments_kind";
  DROP TYPE "public"."enum_incoming_payments_status";
  DROP TYPE "public"."enum_incoming_payments_currency";
  DROP TYPE "public"."enum_incoming_payments_method";
  DROP TYPE "public"."enum_incoming_payments_allocated_rule";
  DROP TYPE "public"."enum_payer_pairings_method";
  DROP TYPE "public"."enum_payment_reports_status";
  DROP TYPE "public"."enum_payment_reports_method";
  DROP TYPE "public"."enum_payment_reports_currency";
  DROP TYPE "public"."enum_pages_hero_links_link_type";
  DROP TYPE "public"."enum_pages_hero_links_link_appearance";
  DROP TYPE "public"."enum_pages_blocks_cta_links_link_type";
  DROP TYPE "public"."enum_pages_blocks_cta_links_link_appearance";
  DROP TYPE "public"."enum_pages_blocks_content_columns_size";
  DROP TYPE "public"."enum_pages_blocks_content_columns_link_type";
  DROP TYPE "public"."enum_pages_blocks_content_columns_link_appearance";
  DROP TYPE "public"."enum_pages_blocks_gallery_columns";
  DROP TYPE "public"."enum_pages_blocks_listing_filters_posts_kind";
  DROP TYPE "public"."enum_pages_blocks_listing_filters_places_kind";
  DROP TYPE "public"."enum_pages_blocks_listing_filters_facilities_kind";
  DROP TYPE "public"."enum_pages_blocks_listing_source";
  DROP TYPE "public"."enum_pages_blocks_listing_sort";
  DROP TYPE "public"."enum_pages_hero_type";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_type";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_appearance";
  DROP TYPE "public"."enum__pages_v_blocks_cta_links_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_cta_links_link_appearance";
  DROP TYPE "public"."enum__pages_v_blocks_content_columns_size";
  DROP TYPE "public"."enum__pages_v_blocks_content_columns_link_type";
  DROP TYPE "public"."enum__pages_v_blocks_content_columns_link_appearance";
  DROP TYPE "public"."enum__pages_v_blocks_gallery_columns";
  DROP TYPE "public"."enum__pages_v_blocks_listing_filters_posts_kind";
  DROP TYPE "public"."enum__pages_v_blocks_listing_filters_places_kind";
  DROP TYPE "public"."enum__pages_v_blocks_listing_filters_facilities_kind";
  DROP TYPE "public"."enum__pages_v_blocks_listing_source";
  DROP TYPE "public"."enum__pages_v_blocks_listing_sort";
  DROP TYPE "public"."enum__pages_v_version_hero_type";
  DROP TYPE "public"."enum__pages_v_published_locale";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_posts_newsletter_visibility";
  DROP TYPE "public"."enum_posts_status";
  DROP TYPE "public"."enum__posts_v_version_newsletter_visibility";
  DROP TYPE "public"."enum__posts_v_published_locale";
  DROP TYPE "public"."enum__posts_v_version_status";
  DROP TYPE "public"."enum_tags_newsletter_frequency";
  DROP TYPE "public"."enum_legal_documents_type";
  DROP TYPE "public"."enum_legal_documents_status";
  DROP TYPE "public"."enum__legal_documents_v_version_type";
  DROP TYPE "public"."enum__legal_documents_v_published_locale";
  DROP TYPE "public"."enum__legal_documents_v_version_status";
  DROP TYPE "public"."enum_albums_status";
  DROP TYPE "public"."enum__albums_v_published_locale";
  DROP TYPE "public"."enum__albums_v_version_status";
  DROP TYPE "public"."enum_album_photos_people";
  DROP TYPE "public"."enum_album_photos_review_status";
  DROP TYPE "public"."enum_biographies_name_language";
  DROP TYPE "public"."enum_biographies_born_precision";
  DROP TYPE "public"."enum_biographies_died_precision";
  DROP TYPE "public"."enum_biographies_link_type";
  DROP TYPE "public"."enum_biographies_status";
  DROP TYPE "public"."enum__biographies_v_version_name_language";
  DROP TYPE "public"."enum__biographies_v_version_born_precision";
  DROP TYPE "public"."enum__biographies_v_version_died_precision";
  DROP TYPE "public"."enum__biographies_v_version_link_type";
  DROP TYPE "public"."enum__biographies_v_published_locale";
  DROP TYPE "public"."enum__biographies_v_version_status";
  DROP TYPE "public"."enum_places_kind";
  DROP TYPE "public"."enum_places_link_type";
  DROP TYPE "public"."enum_places_status";
  DROP TYPE "public"."enum__places_v_version_kind";
  DROP TYPE "public"."enum__places_v_version_link_type";
  DROP TYPE "public"."enum__places_v_published_locale";
  DROP TYPE "public"."enum__places_v_version_status";
  DROP TYPE "public"."enum_facilities_hours_days";
  DROP TYPE "public"."enum_facilities_kind";
  DROP TYPE "public"."enum_facilities_link_type";
  DROP TYPE "public"."enum_facilities_status";
  DROP TYPE "public"."enum__facilities_v_version_hours_days";
  DROP TYPE "public"."enum__facilities_v_version_kind";
  DROP TYPE "public"."enum__facilities_v_version_link_type";
  DROP TYPE "public"."enum__facilities_v_published_locale";
  DROP TYPE "public"."enum__facilities_v_version_status";
  DROP TYPE "public"."enum_timeline_entries_when_precision";
  DROP TYPE "public"."enum_timeline_entries_link_type";
  DROP TYPE "public"."enum_timeline_entries_status";
  DROP TYPE "public"."enum__timeline_entries_v_version_when_precision";
  DROP TYPE "public"."enum__timeline_entries_v_version_link_type";
  DROP TYPE "public"."enum__timeline_entries_v_published_locale";
  DROP TYPE "public"."enum__timeline_entries_v_version_status";
  DROP TYPE "public"."enum_quotes_original_language";
  DROP TYPE "public"."enum_quotes_status";
  DROP TYPE "public"."enum__quotes_v_version_original_language";
  DROP TYPE "public"."enum__quotes_v_published_locale";
  DROP TYPE "public"."enum__quotes_v_version_status";
  DROP TYPE "public"."enum_redirects_to_type";
  DROP TYPE "public"."enum_redirects_type";
  DROP TYPE "public"."enum_redirects_origin";
  DROP TYPE "public"."enum_forms_confirmation_type";
  DROP TYPE "public"."enum_forms_keep_for";
  DROP TYPE "public"."enum_publications_provenance";
  DROP TYPE "public"."enum_publications_access";
  DROP TYPE "public"."enum_publications_status";
  DROP TYPE "public"."enum__publications_v_version_provenance";
  DROP TYPE "public"."enum__publications_v_version_access";
  DROP TYPE "public"."enum__publications_v_published_locale";
  DROP TYPE "public"."enum__publications_v_version_status";
  DROP TYPE "public"."enum_publication_entries_provenance";
  DROP TYPE "public"."enum_publication_entries_access";
  DROP TYPE "public"."enum_publication_entries_status";
  DROP TYPE "public"."enum__publication_entries_v_version_provenance";
  DROP TYPE "public"."enum__publication_entries_v_version_access";
  DROP TYPE "public"."enum__publication_entries_v_published_locale";
  DROP TYPE "public"."enum__publication_entries_v_version_status";
  DROP TYPE "public"."enum_publication_files_kind";
  DROP TYPE "public"."enum_publication_files_access";
  DROP TYPE "public"."enum_locations_hours_days";
  DROP TYPE "public"."enum_locations_time_zone";
  DROP TYPE "public"."enum_locations_address_country";
  DROP TYPE "public"."enum_locations_waiver_rule";
  DROP TYPE "public"."enum_legal_entities_mailing_address_country";
  DROP TYPE "public"."enum_legal_entities_tax_status";
  DROP TYPE "public"."enum_activities_repeats_days";
  DROP TYPE "public"."enum_activities_times_from";
  DROP TYPE "public"."enum_activities_times_until";
  DROP TYPE "public"."enum_activities_attendance";
  DROP TYPE "public"."enum_activities_repeats_every";
  DROP TYPE "public"."enum_activities_repeats_week";
  DROP TYPE "public"."enum_activities_repeats_day";
  DROP TYPE "public"."enum_donations_receipted_by";
  DROP TYPE "public"."enum_donations_currency";
  DROP TYPE "public"."enum_donations_method";
  DROP TYPE "public"."enum_donations_status";
  DROP TYPE "public"."enum__donations_v_version_receipted_by";
  DROP TYPE "public"."enum__donations_v_version_currency";
  DROP TYPE "public"."enum__donations_v_version_method";
  DROP TYPE "public"."enum__donations_v_version_status";
  DROP TYPE "public"."enum_recurring_donations_processor";
  DROP TYPE "public"."enum_recurring_donations_currency";
  DROP TYPE "public"."enum_recurring_donations_interval";
  DROP TYPE "public"."enum_recurring_donations_status";
  DROP TYPE "public"."enum_events_sessions_starttime_tz";
  DROP TYPE "public"."enum_events_sessions_endtime_tz";
  DROP TYPE "public"."enum_events_attendance";
  DROP TYPE "public"."enum_events_waiver_rule";
  DROP TYPE "public"."enum_events_lodging_offer";
  DROP TYPE "public"."enum_events_lodging_nights";
  DROP TYPE "public"."enum_events_lodging_pricing_mode";
  DROP TYPE "public"."enum_events_lodging_pricing_currency";
  DROP TYPE "public"."enum_events_lodging_pricing_unit";
  DROP TYPE "public"."enum_events_lodging_pricing_settlement";
  DROP TYPE "public"."enum_events_pricing_mode";
  DROP TYPE "public"."enum_events_pricing_currency";
  DROP TYPE "public"."enum_events_pricing_unit";
  DROP TYPE "public"."enum_events_pricing_settlement";
  DROP TYPE "public"."enum_events_newsletter_visibility";
  DROP TYPE "public"."enum_events_status";
  DROP TYPE "public"."enum__events_v_version_sessions_starttime_tz";
  DROP TYPE "public"."enum__events_v_version_sessions_endtime_tz";
  DROP TYPE "public"."enum__events_v_version_attendance";
  DROP TYPE "public"."enum__events_v_version_waiver_rule";
  DROP TYPE "public"."enum__events_v_version_lodging_offer";
  DROP TYPE "public"."enum__events_v_version_lodging_nights";
  DROP TYPE "public"."enum__events_v_version_lodging_pricing_mode";
  DROP TYPE "public"."enum__events_v_version_lodging_pricing_currency";
  DROP TYPE "public"."enum__events_v_version_lodging_pricing_unit";
  DROP TYPE "public"."enum__events_v_version_lodging_pricing_settlement";
  DROP TYPE "public"."enum__events_v_version_pricing_mode";
  DROP TYPE "public"."enum__events_v_version_pricing_currency";
  DROP TYPE "public"."enum__events_v_version_pricing_unit";
  DROP TYPE "public"."enum__events_v_version_pricing_settlement";
  DROP TYPE "public"."enum__events_v_version_newsletter_visibility";
  DROP TYPE "public"."enum__events_v_published_locale";
  DROP TYPE "public"."enum__events_v_version_status";
  DROP TYPE "public"."enum_registrations_party_age_group";
  DROP TYPE "public"."enum_registrations_party_gender";
  DROP TYPE "public"."enum_registrations_payment_entries_method";
  DROP TYPE "public"."enum_registrations_payment_entries_source";
  DROP TYPE "public"."enum_registrations_guest_address_country";
  DROP TYPE "public"."enum_registrations_status";
  DROP TYPE "public"."enum_registrations_gender";
  DROP TYPE "public"."enum_registrations_payment_status";
  DROP TYPE "public"."enum_registrations_payment_settlement";
  DROP TYPE "public"."enum_registrations_payment_currency";
  DROP TYPE "public"."enum_registrations_payment_declared_method";
  DROP TYPE "public"."enum_registrations_payment_processor";
  DROP TYPE "public"."enum_stay_types_duration_type";
  DROP TYPE "public"."enum_stay_types_allow_guest_booking";
  DROP TYPE "public"."enum_stay_types_pricing_mode";
  DROP TYPE "public"."enum_stay_types_pricing_currency";
  DROP TYPE "public"."enum_stay_types_pricing_unit";
  DROP TYPE "public"."enum_stay_types_pricing_settlement";
  DROP TYPE "public"."enum_stay_types_waiver_rule";
  DROP TYPE "public"."enum_stay_rooms_capacity_mode";
  DROP TYPE "public"."enum_stay_rooms_resource_type";
  DROP TYPE "public"."enum_schedules_recurring_slots_day";
  DROP TYPE "public"."enum_schedules_exceptions_type";
  DROP TYPE "public"."enum_schedules_schedule_type";
  DROP TYPE "public"."enum_reservations_party_age_group";
  DROP TYPE "public"."enum_reservations_party_gender";
  DROP TYPE "public"."enum_reservations_payment_entries_method";
  DROP TYPE "public"."enum_reservations_payment_entries_source";
  DROP TYPE "public"."enum_reservations_guest_address_country";
  DROP TYPE "public"."enum_reservations_status";
  DROP TYPE "public"."enum_reservations_gender";
  DROP TYPE "public"."enum_reservations_purpose";
  DROP TYPE "public"."enum_reservations_payment_status";
  DROP TYPE "public"."enum_reservations_payment_settlement";
  DROP TYPE "public"."enum_reservations_payment_currency";
  DROP TYPE "public"."enum_reservations_payment_declared_method";
  DROP TYPE "public"."enum_reservations_payment_processor";
  DROP TYPE "public"."enum_coupons_kind";
  DROP TYPE "public"."enum_variants_identifiers_type";
  DROP TYPE "public"."enum_variants_scan_code_format";
  DROP TYPE "public"."enum_variants_status";
  DROP TYPE "public"."enum__variants_v_version_identifiers_type";
  DROP TYPE "public"."enum__variants_v_version_scan_code_format";
  DROP TYPE "public"."enum__variants_v_published_locale";
  DROP TYPE "public"."enum__variants_v_version_status";
  DROP TYPE "public"."enum_products_identifiers_type";
  DROP TYPE "public"."enum_products_scan_code_format";
  DROP TYPE "public"."enum_products_status";
  DROP TYPE "public"."enum__products_v_version_identifiers_type";
  DROP TYPE "public"."enum__products_v_version_scan_code_format";
  DROP TYPE "public"."enum__products_v_published_locale";
  DROP TYPE "public"."enum__products_v_version_status";
  DROP TYPE "public"."enum_carts_currency";
  DROP TYPE "public"."enum_orders_lines_discounts_kind";
  DROP TYPE "public"."enum_orders_payment_entries_method";
  DROP TYPE "public"."enum_orders_payment_entries_source";
  DROP TYPE "public"."enum_orders_status";
  DROP TYPE "public"."enum_orders_currency";
  DROP TYPE "public"."enum_orders_payment_status";
  DROP TYPE "public"."enum_orders_fulfillment_method";
  DROP TYPE "public"."enum_orders_fulfillment_status";
  DROP TYPE "public"."enum_transactions_lines_discounts_kind";
  DROP TYPE "public"."enum_transactions_payment_method";
  DROP TYPE "public"."enum_transactions_status";
  DROP TYPE "public"."enum_transactions_currency";
  DROP TYPE "public"."enum_transactions_fulfillment_method";
  DROP TYPE "public"."enum_issues_kind";
  DROP TYPE "public"."enum_issues_status";
  DROP TYPE "public"."enum_subscribers_subscriptions_status";
  DROP TYPE "public"."enum_suppressions_reason";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_log_parent_task_slug";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_payment_instructions_methods_offered_for";
  DROP TYPE "public"."enum_payment_instructions_methods_method";
  DROP TYPE "public"."enum_payment_instructions_methods_bank_details";
  DROP TYPE "public"."enum_payment_instructions_giving_ways_kind";
  DROP TYPE "public"."enum__payment_instructions_v_version_methods_offered_for";
  DROP TYPE "public"."enum__payment_instructions_v_version_methods_method";
  DROP TYPE "public"."enum__payment_instructions_v_version_methods_bank_details";
  DROP TYPE "public"."enum__payment_instructions_v_version_giving_ways_kind";
  DROP TYPE "public"."enum_header_nav_items_panel_groups_items_icon";
  DROP TYPE "public"."enum_header_nav_items_panel_groups_items_link_type";
  DROP TYPE "public"."enum_header_blocks_nav_promo_link_type";
  DROP TYPE "public"."enum_header_blocks_listing_filters_posts_kind";
  DROP TYPE "public"."enum_header_blocks_listing_filters_places_kind";
  DROP TYPE "public"."enum_header_blocks_listing_filters_facilities_kind";
  DROP TYPE "public"."enum_header_blocks_listing_source";
  DROP TYPE "public"."enum_header_blocks_listing_sort";
  DROP TYPE "public"."enum_header_nav_items_link_type";
  DROP TYPE "public"."enum_header_nav_items_panel_cta_link_type";
  DROP TYPE "public"."enum_header_ctas_link_type";
  DROP TYPE "public"."enum_header_ctas_appearance";
  DROP TYPE "public"."enum_header_notifications_tone";
  DROP TYPE "public"."enum_footer_content_columns_size";
  DROP TYPE "public"."enum_footer_navigation_groups_navigation_links_link_type";
  DROP TYPE "public"."enum_footer_utility_links_link_type";
  DROP TYPE "public"."enum_footer_social_links_link_network";
  DROP TYPE "public"."enum_store_settings_shipping_rates_countries";
  DROP TYPE "public"."enum_store_settings_tax_rates_country";`)
}
