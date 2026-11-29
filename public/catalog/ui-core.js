import { telegram as tg, confirmAction, haptic, bindDialog } from './telegram-ui.js';
const root = document.querySelector('#shop-root');
const dialog = document.querySelector('#shop-dialog');
const language = document.querySelector('#language');
const status = document.querySelector('#status');
const marketCategories = [["business","អាជីវកម្ម","Business"],["hr","ធនធានមនុស្ស","HR & Admin"],["finance","ហិរញ្ញវត្ថុ","Finance"],["inventory","ស្តុក និងទ្រព្យសម្បត្តិ","Inventory"],["productivity","ការងារប្រចាំថ្ងៃ","Productivity"],["shopping","ទិញ និងលក់","Shopping"],["ai","ឧបករណ៍ AI","AI Tools"],["education","ការអប់រំ","Education"],["transport","ដឹកជញ្ជូន និងកក់","Transport & Booking"],["creator","បង្កើតមាតិកា","Creator Tools"],["games","ហ្គេម","Games"],["utilities","ឧបករណ៍ជំនួយ","Utilities"],["other","ផ្សេងៗ","Other"]];
const dictionary = {
 logoChooseFile:['ជ្រើសឯកសារ Logo','Choose logo file'],
 logoUpload:['ផ្ទុក Logo','Upload logo'],
 logoPreview:['មើលរូប Logo','Logo preview'],
 logoPreviewReady:['រូប Logo អាចបង្ហាញបាន។ សូមចុច Save។','Logo preview loaded. Save the product.'],
 logoPreviewFailed:['មិនអាចបង្ហាញរូបនេះបានទេ។ សូមប្រើ PNG ឬ JPG ដែលបានផ្ទុក។','Image cannot be displayed. Upload a PNG or JPG instead.'],
 logoConsent:['សូមជ្រើសរូប និងយល់ព្រមចំពោះតំណសាធារណៈ។','Choose a logo file and confirm public access.'],
 logoSaveHint:['ផ្ទុករូប PNG/JPG មិនលើស 5 MB រួចចុច Save ផលិតផល។','Upload a PNG/JPG up to 5 MB, then save the product.'],

 productKeyHint:['ប្រើអក្សរអង់គ្លេសតូច លេខ ឬសញ្ញា - ចំនួន ២–២៤ តួអក្សរ។ ចាប់ផ្តើមដោយអក្សរ។','Use 2–24 lowercase English letters, digits or hyphens, starting with a letter.'],
 product_key_invalid:['Product key មិនត្រឹមត្រូវ។ ប្រើអក្សរតូច លេខ ឬសញ្ញា - ចំនួន ២–២៤ តួអក្សរ។','Invalid product key. Use 2–24 lowercase letters, digits or hyphens, starting with a letter.'],
 product_key_exists:['Product key នេះមានរួចហើយ។ សូមជ្រើស key ថ្មី ឬកែផលិតផលចាស់។','This product key already exists. Choose a new key or edit the existing product.'],
 launchTitle:['ត្រៀមបើកលក់','Launch readiness'],
 launchNotice:['បញ្ជីនេះជាកំណត់ត្រាផ្ទៀងផ្ទាត់ដោយ Owner មិនមែនជាការធានា ឬបើកការលក់ដោយស្វ័យប្រវត្តិទេ។','Owner-recorded checks only. This does not verify evidence or enable a public launch.'],
 launch_ios:['តេស្ត iPhone ពិត','Physical iPhone test'],launch_android:['តេស្ត Android ពិត','Physical Android test'],launch_desktop:['តេស្ត Telegram Desktop','Telegram Desktop test'],launch_provider:['ផ្ទៀងផ្ទាត់អ្នកផ្តល់សេវាទូទាត់','Payment provider verification'],launch_backup:['Production Backup និង Restore ដាច់ដោយឡែក','Production backup and isolated restore'],launch_entitlement:['បើក និងដកសិទ្ធិកម្មវិធីពិត','Actual app activation and revocation'],launch_legal:['អនុម័ត Terms និង Privacy Policy','Approved terms and privacy policy'],launch_signoff:['Owner អនុម័តការត្រៀមបើកលក់','Owner readiness sign-off'],
 launchEvidence:['កំណត់ត្រាភស្តុតាង (មិនដាក់លេខសម្ងាត់ ឬទិន្នន័យអតិថិជន)','Evidence note (no secrets or customer data)'],launchDone:['បានផ្ទៀងផ្ទាត់','Recorded as checked'],launchPending:['រង់ចាំផ្ទៀងផ្ទាត់','Not checked'],launch_invalid:['សូមបំពេញភស្តុតាងត្រឹមត្រូវ។','Enter a valid evidence note.'],launch_conflict:['មានការកែប្រែថ្មី សូមបើកឡើងវិញ។','Checklist changed. Reopen and retry.'],launch_prerequisites:['ត្រូវបំពេញចំណុចមុនទាំងអស់សិន។','Complete all preceding checks first.'],launchGuide:['ចាប់ផ្តើមប្រើ Marketplace','Getting started'],
 launchGuideText:['ស្វែងរក App ក្នុង Discover។ មើលព័ត៌មាន និងស្នើ Trial ប្រសិនបើមាន។ បន្ទាប់ពីទូទាត់ សូមមើល Orders និង My Apps។ សម្រាប់ជំនួយ សូមប្រើ Messages។','Browse Discover, open app details and request a trial where available. After payment, check Orders and My Apps. Use Messages for assistance.'],
 launchDraft:['គំរូសារផ្សព្វផ្សាយ (មិនទាន់ផ្សាយ)','Launch campaign draft (not published)'],
 launchDraftText:['ស្វែងរកកម្មវិធីអាជីវកម្មក្នុង Dalin App Marketplace។ មើលព័ត៌មាន និងទាក់ទងក្រុមលក់សម្រាប់តម្លៃ និងការសាកល្បង។','Explore business apps in Dalin App Marketplace. View app details and contact sales for pricing and available trials.'],

 notif_trial_pending:['សំណើសាកល្បងរង់ចាំអនុម័ត','Trial request awaiting approval'],
 notif_trial_active:['បានកត់បើកសិទ្ធិសាកល្បង','Trial activation recorded'],
 notif_trial_due:['ការសាកល្បងជិតផុតកំណត់','Trial ending soon'],
 notif_trial_expired:['ការសាកល្បងផុតកំណត់','Trial expired'],
 notif_trial_rejected:['សំណើសាកល្បងមិនបានអនុម័ត','Trial request rejected'],

 paymentSandbox:['ការទូទាត់សាកល្បង · មិនមែនប្រាក់ពិត','Sandbox payment · not real funds'],paymentLegacy:['បរិស្ថានទូទាត់មិនបានកត់ត្រា','Payment environment not recorded'],paymentPaidAt:['ថ្ងៃទូទាត់','Paid at'],sandbox_fulfillment_disabled:['មិនអាចបើកសិទ្ធិពីប្រាក់សាកល្បងបានទេ។','Sandbox payments cannot activate access.'],paymentCreatedAt:['ថ្ងៃបញ្ជាទិញ','Ordered at'],

 trialCenter:['ការសាកល្បង','Free trials'],trialManualDays:['ថ្ងៃសាកល្បងដោយ Owner (0 = បិទ)','Manual trial days (0 = disabled)'],trialManualHint:['សម្រាប់កម្មវិធីដែលមិនមានប្រព័ន្ធ Trial ផ្ទាល់។ Owner ត្រូវបើកសិទ្ធិក្នុងកម្មវិធីពិតជាមុន។','For apps without an existing trial integration. Owner must activate access in the actual app first.'],trialRequest:['ស្នើសាកល្បង','Request free trial'],trialDuration:['ចំនួនថ្ងៃសាកល្បង','Trial days'],trial_pending:['រង់ចាំអនុម័ត','Trial pending'],trial_active:['បានកត់បើកសិទ្ធិ','Trial active (recorded)'],trial_rejected:['មិនអនុម័ត','Trial rejected'],trial_expired:['ផុតកំណត់','Trial expired'],trial_due:['ជិតផុតកំណត់','Trial ending soon'],trialApprove:['កត់ថាបានបើកសិទ្ធិ','Record trial activation'],trialReject:['មិនអនុម័ត','Reject trial'],trialConfirm:['តើបានបើកសិទ្ធិក្នុងកម្មវិធីពិតរួចហើយឬ?','Have you already activated access in the actual app?'],trialDisclaimer:['ការកត់ត្រានេះមិនបើក ឬបិទសិទ្ធិក្នុងកម្មវិធីផ្សេងដោយស្វ័យប្រវត្តិទេ។','This record does not automatically grant or revoke access in other apps.'],trial_invalid:['សូមពិនិត្យលក្ខខណ្ឌសាកល្បង។','Check the trial requirements.'],trial_duplicate:['មានសំណើសាកល្បង ឬការទិញរួចហើយ។','A trial or purchase already exists.'],trialLegacy:['សំណើតាម Bot','Bot trial requests'],trialUpgrade:['ទិញការជាវ','Buy subscription'],

 setupTitle:['ព័ត៌មានផលិតផល និងតម្លៃ','Product & pricing setup'],
 setupBasic:['១. ព័ត៌មានទូទៅ','1. Basic information'],
 setupLinks:['២. តំណកម្មវិធី','2. App links'],
 setupMedia:['៣. រូបភាព និងវីដេអូ','3. Images and video'],
 setupPricing:['៤. តម្លៃ និងស្ថានភាព','4. Pricing and status'],
 setupVersion:['ព័ត៌មានកំណែ','Version history'],
 setupReadiness:['ព័ត៌មានដែលបានបំពេញ','Listing completeness'],
 setupMissing:['នៅខ្វះ','Missing'],
 setupLogo:['រូបតំណាង','App icon'],
 setupCover:['រូបគម្រប','Cover'],
 setupScreens:['រូបអេក្រង់','Screenshots'],
 setupDemo:['វីដេអូគំរូ','Demo video'],
 setupDescription:['ពិពណ៌នាពីរភាសា','Bilingual descriptions'],
 setupPrice:['តម្លៃបានកំណត់','Price configured'],
 setupTrialLink:['តំណចូលប្រើប្រាស់ឯកជន','Private access link'],
 setupTrialNotice:['តំណឯកជននេះប្រើសម្រាប់ការបើកសិទ្ធិ។ មិនមែនជាតំណសាកល្បងសាធារណៈទេ។','This private link is used for access activation, not a public free trial link.'],
 setupPriceNotice:['Stars សម្រាប់ Telegram និង USD សម្រាប់ Web ដាច់ដោយឡែក។ មិនមានការកាត់ប្រាក់បន្តដោយស្វ័យប្រវត្តិទេ។','Stars for Telegram and USD for web are separate. Renewal is not automatically charged.'],
 setupNoPrice:['សូមទាក់ទងក្រុមលក់សម្រាប់ព័ត៌មានតម្លៃ។','Contact sales for pricing information.'],
 setupActivation:['ក្រោយទូទាត់ Owner ត្រូវបញ្ជាក់ការបើកសិទ្ធិ។','After payment, access activation requires owner confirmation.'],
 setupExternal:['កម្មវិធីខាងក្រៅមិនទាន់អាចទូទាត់ក្នុង Marketplace។','Marketplace checkout is disabled for third-party listings.'],
 setupCheckNotice:['បញ្ជីនេះពិនិត្យតែព័ត៌មានដែលបានបញ្ចូល មិនផ្ទៀងផ្ទាត់តំណ ឬការទូទាត់ពិតទេ។','This checks configured fields only, not actual link validity or payment readiness.'],
 setupPriceUnset:['មិនទាន់កំណត់តម្លៃ','Price not configured'],

 studioCreatePost:['បង្កើតប្រកាស','Create post'],
 studioStepDestination:['១. គោលដៅផ្សព្វផ្សាយ','1. Publish to'],
 studioStepContent:['២. ប្រភេទមាតិកា','2. Content type'],
 studioStepCaption:['៣. សារភ្ជាប់','3. Caption'],
 studioShortText:['អត្ថបទ','Text'],
 studioShortBanner:['បដា','Banner'],
 studioShortPoster:['រូបផ្សព្វផ្សាយ','Poster'],
 studioAddVideo:['បន្ថែមវីដេអូ','Add video'],
 studioAddMediaHint:['ផ្ទុក MP4 ឬជ្រើសពី Media Library','Upload MP4 or choose from Media Library'],
 studioMediaOptions:['តំណវីដេអូ / Media Library','Video URL / Media Library'],
 studioCaptionPlaceholder:['សរសេរសាររបស់អ្នក...','Write your message...'],
 studioPostOptions:['ជម្រើសផលិតផល និងតំណបន្ថែម','Product and link options'],
 studioPreviewPost:['មើលជាមុន មុនផ្សព្វផ្សាយ','Preview before publishing'],

 compactOverview:['ទិដ្ឋភាពទូទៅ','Overview'],
 compactManage:['គ្រប់គ្រង','Manage'],
 compactProducts:['គ្រប់គ្រងផលិតផល','Manage products'],
 compactFilters:['តម្រង','Filters'],
 compactNoOrders:['មិនមានការបញ្ជាទិញ','No orders yet'],
 compactNoOrdersStaff:['ការបញ្ជាទិញថ្មីនឹងបង្ហាញនៅទីនេះ។','New customer orders will appear here.'],
 compactNoMessagesStaff:['សារអតិថិជននឹងបង្ហាញនៅទីនេះ។','Customer conversations will appear here.'],
 compactDestination:['គោលដៅផ្ញើ','Publish to'],
 compactRouteChannel:['Channel','Channel'],
 compactRouteGroup:['Group','Group'],
 compactRouteSubscribers:['អ្នកជាវ','Subscribers'],
 compactRouteTest:['សាកល្បង','Test'],
 compactSaved:['តំណរក្សាទុក','Saved links'],
 compactDeveloperHome:['អ្នកអភិវឌ្ឍ','Developer'],

 savedDestinations:['តំណដែលបានរក្សាទុក','Saved destinations'],
 savedChoose:['ជ្រើសតំណដែលបានរក្សាទុក','Choose saved destination'],
 savedName:['ឈ្មោះសម្គាល់','Destination name'],
 savedSave:['រក្សាទុកតំណ','Save link'],
 savedRemove:['ដកចេញពីបញ្ជី','Remove saved link'],
 savedConfirm:['ដកតំណនេះចេញពីបញ្ជីដែលបានរក្សាទុក?','Remove this saved link?'],
 savedHint:['រក្សាទុកតំណសាធារណៈ Channel ឬ Group។ ការរក្សាទុកមិនផ្ញើសារទេ។','Save public channel or group links. Saving does not publish a post.'],
 destination_invalid:['សូមបញ្ចូលឈ្មោះ និងតំណសាធារណៈត្រឹមត្រូវ។','Enter a name and a valid public destination.'],
 destination_limit:['អាចរក្សាទុកបាន ៥០ តំណ។','Up to 50 saved destinations.'],

 helpCenter:['មជ្ឈមណ្ឌលជំនួយ','Help Center'],
 helpCustomer:['ការណែនាំអតិថិជន','Customer guide'],
 helpDeveloper:['ការណែនាំអ្នកអភិវឌ្ឍ','Developer guide'],
 helpPayment:['ការទូទាត់ និងការសងប្រាក់','Payment & refund help'],
 helpPrivacy:['ព័ត៌មានឯកជនភាព','Privacy information'],
 helpSupport:['ទាក់ទងក្រុមជំនួយ','Contact support'],
 helpCustomerText:['ជ្រើសកម្មវិធីក្នុង Discover → Details → Buy ឬស្នើសាកល្បង។ ក្រោយការទូទាត់ Owner ត្រូវបើកសិទ្ធិ។ ពិនិត្យ Orders និង My Apps។','Choose an app in Discover → Details → Buy or request a trial. After payment, the owner must activate access. Check Orders and My Apps.'],
 helpDeveloperText:['ប្តូរទៅ Developer Workspace ចុះឈ្មោះ និងរង់ចាំការអនុម័ត។ ដាក់ស្នើកម្មវិធីជាមួយតំណសាធារណៈ។ ការទូទាត់ក្នុង Marketplace សម្រាប់កម្មវិធីខាងក្រៅមិនទាន់បើកទេ។','Switch to Developer Workspace, register and await approval. Submit an app with public links. Marketplace checkout for third-party apps is not enabled.'],
 helpPaymentText:['ពិនិត្យតម្លៃមុនទូទាត់។ ការបន្តសិទ្ធិមិនកាត់ប្រាក់ដោយស្វ័យប្រវត្តិទេ។ ប្រសិនបើមានបញ្ហា សូមផ្ញើលេខ Order ទៅក្រុមជំនួយ។ ការសងប្រាក់ត្រូវពិនិត្យដោយ Owner។','Check pricing before paying. Renewal is not automatically charged. For payment issues, send your order reference to support. Refund requests require owner review.'],
 helpPrivacyText:['ប្រព័ន្ធប្រើអត្តសញ្ញាណ Telegram ព័ត៌មានបញ្ជាទិញ សារ និងកំណត់ត្រាទូទាត់ដើម្បីដំណើរការសេវា។ កុំផ្ញើលេខសម្ងាត់ ឬលេខកូដ OTP។ មេឌៀសាធារណៈ និងការវាយតម្លៃដែលបានអនុម័តអាចបង្ហាញដល់អ្នកដទៃ។ សម្រាប់សំណួរអំពីទិន្នន័យ សូមទាក់ទងក្រុមជំនួយ។','The service uses Telegram identity, order details, messages and payment records to operate. Never send passwords or OTPs. Public media and approved reviews may be visible to others. Contact support for data-related questions.'],

  monitorTitle:["ត្រួតពិនិត្យប្រព័ន្ធ","System monitoring"],
  monitorNotice:["ផ្ទាំងអានតែប៉ុណ្ណោះ។ មិនបង្ហាញ Token, ទិន្នន័យអតិថិជន ឬ Error Log ដើមទេ។","Read-only snapshot. No tokens, customer data or raw error logs."],
  monitorServer:["Server","Server"],
  monitorDB:["មូលដ្ឋានទិន្នន័យ","Database"],
  monitorBot:["Telegram Bot Polling","Telegram bot polling"],
  monitorStorage:["ទំហំផ្ទុក","Storage"],
  monitorUptime:["រយៈពេលដំណើរការ (នាទី)","Uptime (minutes)"],
  monitorMemory:["អង្គចងចាំ RSS","Process RSS memory"],
  monitorAvailable:["ទំហំទំនេរ","Available filesystem space"],
  monitorDBSize:["ទំហំ SQLite និង WAL/SHM","SQLite and WAL/SHM size"],
  monitorMedia:["ទំហំ Media Library","Media library size"],
  monitorFiles:["ឯកសារមេឌៀ","Media files"],
  monitorJobs:["ការងារផ្ទៃក្រោយ","Background jobs"],
  monitorFailed:["បរាជ័យ","Failed"],
  monitorPending:["រង់ចាំ","Pending"],
  monitorDue:["ដល់ពេលដំណើរការ","Due now"],
  monitorRetry:["រង់ចាំសាកឡើងវិញ","Pending retry"],
  monitorDone:["បានបញ្ចប់","Done"],
  monitorRecords:["ចំនួនកំណត់ត្រា","Record counts"],
  monitorLastPoll:["Polling ជោគជ័យចុងក្រោយ","Last successful poll"],
  monitorFailures:["បរាជ័យជាប់គ្នា","Consecutive poll failures"],
  monitorBackup:["Backup & Restore","Backup & restore"],
  monitorBackupHint:["មិនទាន់ផ្ទៀងផ្ទាត់ Backup ឬ Restore ទេ។ ត្រូវពិនិត្យ Railway Volume Backup ដាច់ដោយឡែក។","Backup and restore not verified. Check Railway volume backups separately."],
  monitorRecovery:["កុំ Retry ការទូទាត់ ឬការផ្ញើសារដោយមិនពិនិត្យ។ ប្រើប្រព័ន្ធគ្រប់គ្រងចាស់ក្រោយផ្ទៀងផ្ទាត់។","Do not blindly retry payments or messages. Review existing recovery tools first."],
  monitorChecked:["ពេលត្រួតពិនិត្យ","Checked at"],
  monitor_responding:["កំពុងឆ្លើយតប","Responding"],
  monitor_reachable:["អាចចូលបាន","Reachable"],
  monitor_unavailable:["មិនអាចចូលបាន","Unavailable"],
  monitor_unknown:["មិនទាន់ដឹង","Unknown"],
  monitor_measured:["បានវាស់","Measured"],
  monitor_recent:["Polling ថ្មីៗជោគជ័យ","Recent successful poll"],
  monitor_starting:["កំពុងចាប់ផ្តើម","Starting"],
  monitor_stale:["Polling យឺត","Poll stale"],
  monitor_poll_error:["Polling មានកំហុស","Polling error"],
  reportTitle:["របាយការណ៍អាជីវកម្ម","Business reports"],
  reportMonth:["ខែរបាយការណ៍","Report month"],
  reportLoad:["បង្ហាញរបាយការណ៍","View report"],
  reportNotice:["របាយការណ៍គិតតាមស្ថានភាពកំណត់ត្រាបច្ចុប្បន្ន និងម៉ោងកម្ពុជា។ Stars និង USD មិនត្រូវបានបូកគ្នាទេ។","Current-state report in Cambodia time. Stars and USD are not combined."],
  reportKhqrNotice:["KHQR ចាស់មិនបែងចែក Sandbox និង Production ទេ។ មិនអាចចាត់ទុកជាចំណូលពិតទាំងអស់បានទេ។","Legacy KHQR records do not identify sandbox vs production; not all are confirmed real revenue."],
  reportOrders:["ការទិញមិនទាន់សងប្រាក់","Non-refunded paid orders"],
  reportStars:["Stars មិនទាន់សងប្រាក់","Non-refunded Stars"],
  reportKhqr:["KHQR USD តាមកំណត់ត្រា","Recorded KHQR USD"],
  reportRefundStars:["Stars បានសង (ខែទូទាត់ដើម)","Refunded Stars (original payment month)"],
  reportRefundKhqr:["KHQR បានសង (ខែទូទាត់ដើម)","Refunded KHQR (original payment month)"],
  reportBuyers:["អ្នកទិញ Telegram","Telegram buyers"],
  reportNew:["អ្នកទិញ Telegram លើកដំបូង","First-time Telegram buyers"],
  reportGross:["ប្រាក់ទទួល Developer ដែលបានកត់ត្រា","Recorded developer settlements"],
  reportCommission:["កម្រៃ Marketplace","Marketplace commission"],
  reportEarnings:["ចំណូល Developer","Developer earnings"],
  reportPayouts:["ការទូទាត់ក្រៅប្រព័ន្ធដែលបានកត់ត្រា","Recorded external payouts"],
  reportDaily:["សកម្មភាពប្រចាំថ្ងៃ","Daily activity"],
  reportRanking:["តាមកម្មវិធី","By application"],
  reportMarketing:["លទ្ធផលផ្ញើ Campaign","Campaign delivery results"],
  reportCampaigns:["ចំនួន Campaign","Campaigns"],
  reportTargets:["គោលដៅផ្ញើ","Delivery targets"],
  reportSent:["ផ្ញើបាន","Sent"],
  reportFailed:["បរាជ័យ","Failed"],
  reportSkipped:["បានរំលង","Skipped"],
  reportUncertain:["មិនច្បាស់","Uncertain"],
  reportRemaining:["នៅសល់","Remaining"],
  reportExport:["ទាញយក CSV (Excel)","Download CSV (Excel)"],
  reportPrint:["បោះពុម្ព / Save PDF","Print / Save PDF"],
  reportPrintHint:["ការទាញយក និង Print អាស្រ័យលើ Telegram ឬ Browser ដែលអ្នកប្រើ។","Download and print depend on your Telegram client or browser."],
  report_month_invalid:["សូមជ្រើសខែត្រឹមត្រូវ មិនលើសខែបច្ចុប្បន្ន។","Select a valid month no later than the current month."],
  notif_notificationTitle:["ការជូនដំណឹង","Notifications"],
  notif_notificationHint:["ស្ថានភាពបច្ចុប្បន្នពីប្រព័ន្ធ។ មិនផ្ញើសារ Telegram បន្ថែមទេ។","Current in-app alerts. No extra Telegram messages."],
  notif_notificationEmpty:["មិនមានការជូនដំណឹង","No notifications"],
  notif_notificationRead:["អានរួច","Mark read"],
  notif_notificationAll:["អានទាំងអស់","Mark all read"],
  notif_notificationUnread:["មិនទាន់អាន","Unread"],
  notif_notificationOpen:["បើកផ្នែកពាក់ព័ន្ធ","Open related section"],
  notif_notificationReminder:["បង្ហាញដំណឹងផុតកំណត់ Trial និង Subscription","Show trial and subscription reminders"],
  notif_notificationLimit:["បង្ហាញអតិបរមា ១០០ ដំណឹងបច្ចុប្បន្ន","Showing up to 100 current alerts"],
  notif_notification_invalid:["ដំណឹងបានផ្លាស់ប្តូរ។ សូម Refresh។","Alerts changed. Refresh and try again."],
  notif_order_paid:["បានទូទាត់ប្រាក់ · រង់ចាំបើកសិទ្ធិ","Payment received · awaiting activation"],
  notif_order_delivered:["បានបើកសិទ្ធិ","Access activated"],
  notif_order_refunded:["បានសងប្រាក់","Refund recorded"],
  notif_order_refund_failed:["ការសងប្រាក់ត្រូវពិនិត្យ","Refund needs attention"],
  notif_order_refund_pending:["កំពុងសងប្រាក់","Refund pending"],
  notif_order_review:["ការទិញកំពុងពិនិត្យ","Order under review"],
  notif_subscription_due:["ជិតផុតកំណត់ក្នុង ៧ ថ្ងៃ","Subscription due within 7 days"],
  notif_subscription_expired:["ផុតកំណត់តាមកំណត់ត្រា","Recorded subscription expired"],
  notif_review_approved:["ការវាយតម្លៃបានផ្សាយ","Review published"],
  notif_review_hidden:["ការវាយតម្លៃត្រូវបានលាក់","Review hidden"],
  notif_review_pending:["ការវាយតម្លៃរង់ចាំពិនិត្យ","Review awaiting moderation"],
  notif_owner_paid:["ការទិញបានទូទាត់ · ត្រូវបើកសិទ្ធិ","Paid order needs activation"],
  notif_owner_review:["ការទិញត្រូវពិនិត្យ","Order needs review"],
  notif_owner_refund_failed:["ការសងប្រាក់ត្រូវពិនិត្យ","Refund needs attention"],
  notif_developer_pending:["គណនី Developer រង់ចាំពិនិត្យ","Developer approval pending"],
  notif_developer_approved:["គណនី Developer បានអនុម័ត","Developer approved"],
  notif_developer_rejected:["គណនី Developer មិនបានអនុម័ត","Developer not approved"],
  notif_submission_pending:["កម្មវិធីរង់ចាំពិនិត្យ","App submission pending"],
  notif_submission_approved:["កម្មវិធីបានអនុម័ត","App submission approved"],
  notif_submission_rejected:["កម្មវិធីមិនបានអនុម័ត","App submission rejected"],
  notif_payout_requested:["សំណើទូទាត់កំពុងរង់ចាំ","Payout request pending"],
  notif_payout_paid:["បានកត់ត្រាទូទាត់ក្រៅប្រព័ន្ធ","External payout recorded"],
  notif_payout_rejected:["សំណើទូទាត់ត្រូវបានបដិសេធ","Payout request rejected"],
  notif_message_pending:["សាររង់ចាំឆ្លើយតប","Customer message awaiting reply"],
  notification_invalid:["ដំណឹងបានផ្លាស់ប្តូរ។ សូម Refresh។","Alerts changed. Refresh and try again."],
  mediaLibrary:['បណ្ណាល័យមេឌៀ','Media Library'],
  mediaUpload:['ផ្ទុកឯកសារ','Upload media'],
  mediaChoose:['ជ្រើសពីបណ្ណាល័យ','Choose from library'],
  mediaFile:['ជ្រើសរូបភាព ឬវីដេអូ','Choose image or video'],
  mediaPublic:['ខ្ញុំយល់ព្រមថាឯកសារនេះនឹងមានតំណសាធារណៈ។ មិនត្រូវផ្ទុកឯកសារសម្ងាត់ ឬទិន្នន័យអតិថិជន។','I understand this file will have a public URL. Do not upload confidential or customer data.'],
  mediaLimits:['JPG/PNG ≤ 5 MB; MP4 ≤ 20 MB; សរុប 256 MB / 200 ឯកសារ។','JPG/PNG ≤ 5 MB; MP4 ≤ 20 MB; total 256 MB / 200 files.'],
  mediaEmpty:['មិនទាន់មានឯកសារ','No media yet'],
  mediaUploaded:['បានផ្ទុកឯកសារ','Media uploaded'],
  mediaDuplicate:['ឯកសារនេះមានរួចហើយ','Existing file reused'],
  mediaCopy:['ចម្លងតំណ','Copy URL'],
  mediaUse:['ប្រើឯកសារនេះ','Use this file'],
  media_type:['ប្រភេទឯកសារមិនត្រឹមត្រូវ','Invalid or unsupported file type'],
  media_size:['ឯកសារធំពេក','File too large'],
  media_quota:['បណ្ណាល័យពេញ','Library limit reached'],
  media_busy:['កំពុងផ្ទុកឯកសារផ្សេង','Another upload is in progress'],
  media_public_required:['ត្រូវយល់ព្រមលើតំណសាធារណៈ','Public URL consent required'],
  media_unavailable:['មិនមានកន្លែងផ្ទុក','Storage unavailable'],
  presentationTitle:['ការបង្ហាញផលិតផល','App presentation'],
  presentationCover:['តំណរូបគម្របសាធារណៈ','Public cover image URL'],
  presentationScreens:['តំណ Screenshot (អតិបរមា ៥ បន្ទាត់)','Public screenshot URLs (up to 5 lines)'],
  presentationDemo:['តំណវីដេអូសាធារណៈ ឬ MP4','Public demo video or MP4 URL'],
  presentationFeatured:['បង្ហាញជាកម្មវិធីណែនាំ','Feature this app'],
  presentationVersion:['លេខកំណែ','Release version'],
  presentationNotesKm:['ព័ត៌មានកំណែ (ខ្មែរ)','Release notes (Khmer)'],
  presentationNotesEn:['ព័ត៌មានកំណែ (English)','Release notes (English)'],
  presentationHistory:['ប្រវត្តិកំណែ','Version history'],
  presentationScreensTitle:['រូបភាពកម្មវិធី','Screenshots'],
  presentationDemoTitle:['វីដេអូណែនាំ','Demo video'],
  presentationWatch:['មើលវីដេអូ','Watch demo'],
  presentationShare:['ចែករំលែក','Share app'],
  presentationShareLink:['តំណចែករំលែកកម្មវិធី','App share link'],
  presentationCopy:['ចម្លងតំណ','Copy link'],
  presentationCopied:['បានចម្លងតំណ','Link copied'],
  presentationFeaturedLabel:['កម្មវិធីណែនាំ','Featured'],
  presentationTrial:['ស្នើសាកល្បង','Request trial'],
  presentationMonthly:['ក្នុងមួយខែ','per month'],
  presentationPrice:['តម្លៃ','Pricing'],
  presentationAbout:['អំពីកម្មវិធី','About this app'],
  presentation_invalid:['ពិនិត្យតំណ HTTPS លេខកំណែ និងព័ត៌មានកំណែ។','Check HTTPS media URLs, version and release notes.'],
  navShop:['ស្វែងរក','Discover'],navApps:['កម្មវិធី','My Apps'],navMessages:['សារ','Messages'],navOrders:['ការទិញ','Orders'],navProfile:['គណនី','Profile'],navOwner:['គ្រប់គ្រង','Dashboard'],navDeveloper:['កម្មវិធីខ្ញុំ','My listings'],
  premiumTagline:['កម្មវិធីល្អៗសម្រាប់ការងារប្រចាំថ្ងៃ','Apps for your everyday work'],
  premiumDiscover:['ស្វែងរកកម្មវិធី','Discover apps'],
  premiumReset:['លុបការត្រង','Reset filters'],
  premiumAllApps:['កម្មវិធីទាំងអស់','All applications'],
  premiumListed:['កម្មវិធីដែលបានដាក់ស្នើ','Submitted listings'],
  premiumPublished:['បានផ្សាយ','Live listings'],
  premiumPending:['រង់ចាំពិនិត្យ','Pending review'],
  premiumDraft:['សេចក្តីព្រាង','Drafts'],
  premiumManage:['គ្រប់គ្រង Marketplace','Marketplace management'],
  premiumCatalog:['បញ្ជីផលិតផល','Product catalog'],
  premiumMarketing:['ផ្សព្វផ្សាយ និងប្រូម៉ូសិន','Marketing & promotions'],
  premiumGovernance:['អ្នកអភិវឌ្ឍ និងការវាយតម្លៃ','Developers & reviews'],
  premiumFinance:['ហិរញ្ញវត្ថុ','Finance'],
  premiumOpenTelegram:['បើកកម្មវិធីតាម Telegram ដើម្បីចូលប្រើគណនីរបស់អ្នក។','Open this Mini App from Telegram to access your account.'],
  workspace: ['កន្លែងការងារ','Workspace'],
  workspaceCustomer: ['អតិថិជន','Customer'],
  workspaceDeveloper: ['អ្នកអភិវឌ្ឍ','Developer'],
  workspaceOwner: ['ម្ចាស់ Marketplace','Owner'],
  workspaceSales: ['ក្រុមលក់','Sales'],
  workspacePersonalOrders: ['ការទិញរបស់ខ្ញុំ','My orders'],
  workspaceAllOrders: ['ការបញ្ជាទិញទាំងអស់','All orders'],
  workspacePersonalMessages: ['សាររបស់ខ្ញុំ','My messages'],
  workspaceAllMessages: ['សារអតិថិជន','Customer inbox'],
  workspaceSwitchHint: ['ជ្រើសកន្លែងការងារដើម្បីប្តូរមុខងារ។','Switch workspaces to access the relevant tools.'],
  platformChoose: ['ជ្រើសប្រព័ន្ធបើកកម្មវិធី','Choose a platform'],
  platformPublicHint: ['តំណកម្មវិធីសាធារណៈ','Public app links'],
  marketOpenHintV3: ['ចុចព័ត៌មានសម្រាប់តម្លៃ និងការវាយតម្លៃ ឬ Open ដើម្បីបើកកម្មវិធី។','Use Details for pricing and reviews, or Open to launch an app.'],
  financeTitle:['ចំណូល និងកម្រៃជើងសារ','Revenue & commission'],
  financeNotice:['កំណត់ត្រា USD ដែល Owner ផ្ទៀងផ្ទាត់ដោយដៃ។ មិនភ្ជាប់ធនាគារ មិនផ្ទេរប្រាក់ និងមិនបើក Checkout ខាងក្រៅទេ។','Owner-recorded USD settlements only. No bank integration, money transfers or third-party checkout.'],
  financeGross:['ប្រាក់ដែលបានទទួល','Recorded cleared funds'],
  financeCommission:['កម្រៃ Marketplace','Marketplace commission'],
  financeEarnings:['ចំណូល Developer','Developer earnings'],
  financeAvailable:['សមតុល្យអាចស្នើ','Available to request'],
  financePending:['កំពុងស្នើទូទាត់','Requested payouts'],
  financePaid:['បានកត់ថាទូទាត់','Recorded paid payouts'],
  financeRecord:['កត់ត្រាប្រាក់ដែលបានទទួល','Record cleared funds'],
  financeReference:['លេខយោងឯកសារ','Unique evidence reference'],
  financeRate:['កម្រៃជើងសារ (%)','Commission rate (%)'],
  financeConfirm:['ខ្ញុំបានផ្ទៀងផ្ទាត់ប្រាក់ដែល Marketplace បានទទួល និងអត្រាកម្រៃដែលបានព្រមព្រៀង។','I verified the funds actually received by Marketplace and the agreed commission rate.'],
  financePayout:['ស្នើទូទាត់','Request payout'],
  financeAmount:['ចំនួនទឹកប្រាក់ (USD)','Amount (USD)'],
  financeSales:['កំណត់ត្រាចំណូល','Settlement history'],
  financePayouts:['ប្រវត្តិទូទាត់','Payout history'],
  financeAudit:['ប្រវត្តិត្រួតពិនិត្យ','Financial audit log'],
  financeVoid:['លុបសុពលភាពកំណត់ត្រា','Void record'],
  financeReason:['មូលហេតុ','Reason'],
  financeMarkPaid:['កត់ថាបានទូទាត់ក្រៅប្រព័ន្ធ','Record external payout as paid'],
  financePaidConfirm:['ខ្ញុំបានផ្ទៀងផ្ទាត់ថាការផ្ទេរប្រាក់ក្រៅប្រព័ន្ធបានបញ្ចប់។','I verified that the external transfer has actually completed.'],
  financeRecent:['បង្ហាញ ១០០ កំណត់ត្រាថ្មីៗប៉ុណ្ណោះ។ សរុបគិតពីគ្រប់កំណត់ត្រា។','Shows up to 100 recent records per list; totals include all records.'],
  finance_recorded:['បានកត់ត្រា','Recorded'],finance_voided:['អស់សុពលភាព','Voided'],finance_requested:['បានស្នើ','Requested'],finance_paid:['បានកត់ថាទូទាត់','Recorded paid'],finance_rejected:['បានបដិសេធ','Rejected'],
  finance_invalid:['ពិនិត្យទឹកប្រាក់ អត្រា លេខយោង និងការបញ្ជាក់។','Check amount, rate, reference and confirmation.'],
  finance_duplicate:['លេខយោងនេះបានប្រើរួច។','Reference already used.'],
  finance_conflict:['ស្ថានភាពបានផ្លាស់ប្តូរ ឬទឹកប្រាក់ត្រូវបានកក់រួច។','Record changed or funds are already reserved/paid.'],
  finance_balance:['សមតុល្យមិនគ្រប់គ្រាន់។','Insufficient available recorded balance.'],
  developer: ['អ្នកអភិវឌ្ឍ','Developer'],
  developerDescription: ['ដាក់ស្នើកម្មវិធីសាធារណៈរបស់អ្នកឱ្យម្ចាស់ហាងពិនិត្យ។','Submit your public apps for Marketplace review.'],
  developerName: ['ឈ្មោះអ្នកអភិវឌ្ឍសាធារណៈ','Public developer name'],
  developerRegister: ['ចុះឈ្មោះអ្នកអភិវឌ្ឍ','Register as developer'],
  developerAgreement: ['ខ្ញុំមានសិទ្ធិចែកចាយកម្មវិធី និងមាតិកានេះ ហើយតំណទាំងអស់ជាតំណសាធារណៈ។','I have distribution rights to this app and its content, and all submitted links are public.'],
  developer_pending: ['រង់ចាំការអនុម័ត','Pending approval'],
  developer_approved: ['បានអនុម័ត','Approved'],
  developer_rejected: ['មិនបានអនុម័ត','Rejected'],
  developer_draft: ['សេចក្តីព្រាង','Draft'],
  developerApps: ['កម្មវិធីដែលបានដាក់ស្នើ','Submitted apps'],
  developerSubmit: ['ដាក់ស្នើកម្មវិធី','Submit application'],
  developerSaveDraft: ['រក្សាសេចក្តីព្រាង','Save draft'],
  developerScreenshots: ['តំណរូបភាពសាធារណៈ (អតិបរមា ៣ បន្ទាត់)','Public screenshot URLs (up to 3 lines)'],
  developerDemo: ['តំណវីដេអូណែនាំសាធារណៈ','Public demo video URL'],
  developerPrice: ['តម្លៃ Stars ស្នើសម្រាប់ពេលក្រោយ','Proposed Stars price for later'],
  developerNoCheckout: ['បញ្ជីកម្មវិធីខាងក្រៅបើកបានតាមតំណសាធារណៈ។ មិនទាន់អាចទូទាត់ប្រាក់ក្នុង Marketplace ទេ។','Third-party listings use public app links. Marketplace checkout is not enabled.'],
  developerManage: ['គ្រប់គ្រងអ្នកអភិវឌ្ឍ','Manage developers'],
  developerReject: ['បដិសេធ','Reject'],
  developerPublisher: ['អ្នកបោះពុម្ព','Publisher'],
  developer_invalid: ['ពិនិត្យព័ត៌មាន និងតំណសាធារណៈ។','Check required details and public HTTPS links.'],
  developer_conflict: ['ទិន្នន័យបានផ្លាស់ប្តូរ ឬមិនអាចកែបាន។','Record changed or cannot be edited.'],
  developer_not_approved: ['ត្រូវការការអនុម័តអ្នកអភិវឌ្ឍជាមុន។','Developer approval is required.'],
  developer_checkout_disabled: ['មិនទាន់បើកការទូទាត់សម្រាប់អ្នកអភិវឌ្ឍខាងក្រៅ។','Third-party checkout is disabled.'],
  profile: ['គណនីរបស់ខ្ញុំ','Profile'],
  profileDescription: ['គណនី Telegram និងសកម្មភាព Marketplace របស់អ្នក។','Your Telegram account and Marketplace activity.'],
  profileOrders: ['ការបញ្ជាទិញ','Orders'],
  profileApps: ['កម្មវិធីដែលបានបើកសិទ្ធិ','Activated apps'],
  profileAwaiting: ['រង់ចាំបើកសិទ្ធិ','Awaiting activation'],
  profileReviews: ['ការវាយតម្លៃរបស់ខ្ញុំ','My reviews'],
  profileLanguage: ['ភាសា','Language'],
  reviewsTitle: ['ការវាយតម្លៃ និងមតិយោបល់','Ratings & reviews'],
  reviewVerified: ['អ្នកទិញដែលបានបើកសិទ្ធិ','Verified activated buyer'],
  reviewEmpty: ['មិនទាន់មានការវាយតម្លៃដែលបានអនុម័ត។','No published reviews yet.'],
  reviewWrite: ['សរសេរ ឬកែការវាយតម្លៃ','Write or edit review'],
  reviewRating: ['ចំនួនផ្កាយ','Rating'],
  reviewComment: ['មតិយោបល់ (ជាជម្រើស)','Comment (optional)'],
  reviewNotice: ['មតិយោបល់នឹងត្រូវពិនិត្យមុនផ្សាយ។ កុំបញ្ចូលទិន្នន័យផ្ទាល់ខ្លួន។','Reviews are moderated before publication. Do not include personal information.'],
  reviewIneligible: ['អាចវាយតម្លៃបានក្រោយបើកសិទ្ធិប្រើប្រាស់។','Reviews require an activated purchase.'],
  review_pending: ['រង់ចាំពិនិត្យ','Pending review'],
  review_approved: ['បានផ្សាយ','Published'],
  review_hidden: ['បានលាក់','Hidden'],
  reviewManage: ['គ្រប់គ្រងការវាយតម្លៃ','Manage reviews'],
  reviewApprove: ['អនុម័ត','Approve'],
  reviewHide: ['លាក់','Hide review'],
  reviewSubmitted: ['បានរក្សាទុកសម្រាប់ពិនិត្យ។','Saved for moderation.'],
  review_not_eligible: ['មិនទាន់មានសិទ្ធិវាយតម្លៃ។','An activated purchase is required.'],
  review_invalid: ['ពិនិត្យផ្កាយ ១–៥ និងមតិយោបល់។','Use a rating of 1–5 and a comment up to 500 characters.'],
  review_conflict: ['ទិន្នន័យបានផ្លាស់ប្តូរ។ សូមបើកឡើងវិញ។','Review changed or is no longer eligible. Reopen and try again.'],
  studioGroupTarget: ['Group សម្រាប់ផ្សព្វផ្សាយ', 'Marketing group destination'],
  studioGroupDesc: ['ផ្សាយទៅ Group ដែលអ្នកគ្រប់គ្រង។ មិនមែនក្រុមលក់ផ្ទៃក្នុងទេ។', 'Publish to a group you manage, separate from the internal sales group.'],
  studioGroupHint: ['បញ្ចូលតំណ t.me សាធារណៈ ឬលេខ Chat ID អវិជ្ជមាន។ Bot ត្រូវមានសិទ្ធិផ្ញើសារ។', 'Enter a public t.me link or negative chat ID. The bot must have posting permission.'],
  studioMarketingGroup: ['Telegram Group', 'Telegram group'],
  studioPoster: ['Poster ផ្ទាល់ខ្លួន', 'Custom poster'],
  studioPosterUrl: ['តំណ JPG ឬ PNG (HTTPS)', 'Public JPG or PNG URL (HTTPS)'],
  studioPosterHint: ['ប្រើតំណរូបភាពសាធារណៈផ្ទាល់។', 'Use a direct public image URL.'],
  studioAllHistory: ['ទាំងអស់', 'All destinations'],
  studioDrafts: ['សេចក្តីព្រាង', 'Drafts'],
  studioHistoryEmpty: ['មិនមានប្រវត្តិសម្រាប់គោលដៅនេះទេ។', 'No campaigns match this destination.'],
  studioTestOnly: ['ផ្ញើសាកទៅ Chat ផ្ទាល់របស់ Owner ប៉ុណ្ណោះ', 'Send a test to owner’s private bot chat only'],
  platformTitle: ['ប្រភេទប្រព័ន្ធ', 'Platforms'],
  platformAll: ['គ្រប់ប្រព័ន្ធ', 'All platforms'],
  platformTelegram: ['Telegram', 'Telegram'],
  platformAndroid: ['Android', 'Android'],
  platformWeb: ['Web', 'Web'],
  platformTelegramUrl: ['តំណសាធារណៈ Telegram', 'Public Telegram link'],
  platformAndroidUrl: ['តំណ Google Play Store', 'Google Play Store link'],
  platformWebUrl: ['តំណកម្មវិធី Web', 'Public web app link'],
  platformHelp: ['បញ្ចូលតំណសាធារណៈប៉ុណ្ណោះ។ កុំដាក់តំណសម្ងាត់ ឬតំណបើកសិទ្ធិអតិថិជន។', 'Use public app links only. Never enter private invitations or customer activation links.'],
  platformOpenTelegram: ['បើក Telegram', 'Open Telegram'],
  platformInstall: ['មើលក្នុង Google Play', 'View on Google Play'],
  platformOpenWeb: ['បើក Web', 'Open Web'],
  platform_link_invalid: ['សូមពិនិត្យតំណ HTTPS, t.me ឬ Google Play Store។', 'Check the HTTPS, t.me or Google Play Store link.'],
  myApps: ['កម្មវិធីរបស់ខ្ញុំ', 'My Apps'],
  myAppsDescription: ['តាមដានសិទ្ធិ និងកាលបរិច្ឆេទជាវតាមការបញ្ជាទិញរបស់អ្នក។', 'Track access and subscription dates for your Marketplace purchases.'],
  myAppsEmpty: ['មិនទាន់មានកម្មវិធីដែលបានទូទាត់', 'No paid apps yet'],
  myAppsEmptyHelp: ['កម្មវិធីដែលបានទូទាត់នឹងបង្ហាញនៅទីនេះ។', 'Paid Marketplace purchases will appear here.'],
  subscription_current: ['នៅក្នុងរយៈពេលជាវ', 'Within recorded term'],
  subscription_expired: ['ផុតរយៈពេលជាវ', 'Recorded term expired'],
  date_unknown: ['បានបើកសិទ្ធិ · មិនទាន់កំណត់ថ្ងៃផុតកំណត់', 'Access activated · end date not set'],
  subscriptionEnd: ['ថ្ងៃផុតកំណត់', 'Subscription end date'],
  subscriptionDateEdit: ['កំណត់ថ្ងៃផុតកំណត់', 'Set end date'],
  activatedDate: ['ថ្ងៃបើកសិទ្ធិ', 'Activation date'],
  subscriptionDisclaimer: ['ថ្ងៃផុតកំណត់នេះជាកំណត់ត្រារបស់ហាង។ សិទ្ធិជាក់ស្តែងគ្រប់គ្រងដោយកម្មវិធីនីមួយៗ។', 'Dates are Marketplace records. Actual access is managed by each app.'],
  subscriptionRenew: ['ទិញបន្ត', 'Renew manually'],
  subscriptionAppLink: ['បើកតំណកម្មវិធី', 'Open app link'],
  subscriptionNoLink: ['មិនទាន់មានតំណកម្មវិធី។ សូមទាក់ទងក្រុមលក់។', 'No app link configured. Contact sales.'],
  subscription_date_invalid: ['សូមបញ្ចូលថ្ងៃផុតកំណត់ត្រឹមត្រូវ។', 'Enter a valid end date after activation.'],
  marketplaceTitle: ['ទីផ្សារកម្មវិធី Dalin', 'Dalin App Marketplace'],
  marketSearch: ['ស្វែងរកកម្មវិធី…', 'Search apps…'],
  marketCategory: ['ប្រភេទកម្មវិធី', 'App category'],
  marketAll: ['ទាំងអស់', 'All apps'],
  marketNoResults: ['រកមិនឃើញកម្មវិធី។ សូមប្តូរពាក្យស្វែងរក ឬប្រភេទ។', 'No matching apps. Try another search or category.'],
  marketOpen: ['បើក', 'Open'],
  marketOpenBot: ['បើកក្នុង Bot', 'Open in bot'],
  marketOpenHint: ['បើកព័ត៌មានកម្មវិធី និងសំណើសាកល្បងក្នុង Telegram Bot។', 'Open app information and trial requests in the Telegram bot.'],
  marketDiscover: ['ស្វែងរកកម្មវិធីសម្រាប់ការងារ និងអាជីវកម្មរបស់អ្នក។', 'Discover apps for your work and business.'],
  shopDescription: ['ស្វែងរកកម្មវិធីសម្រាប់វត្តមាន ស្តុក វិក្កយបត្រ និងការកក់។', 'Find apps for attendance, inventory, invoicing and bookings.'],
  catalogTitle: ['បញ្ជីកម្មវិធី', 'App catalog'],
  messagesDescription: ['តាមដានសារ និងឆ្លើយតបក្នុងការសន្ទនារបស់អ្នក។', 'Follow your conversations and reply in one place.'],
  ordersDescription: ['តាមដានការទូទាត់ និងសិទ្ធិប្រើប្រាស់។', 'Track payments and access for each order.'],
  ownerDescription: ['តាមដានការលក់ គ្រប់គ្រងផលិតផល និងផ្សាយដំណឹង។', 'Review sales, manage products and publish updates.'],
  noChatsTitle: ['មិនទាន់មានការសន្ទនា', 'No conversations yet'],
  noChatsHelp: ['អ្នកអាចជ្រើសរើសផលិតផល ឬចាប់ផ្ដើមការសន្ទនាជាមួយក្រុមលក់។', 'Choose an app or start a conversation with the sales team.'],
  noOrdersTitle: ['មិនទាន់មានការបញ្ជាទិញ', 'No orders yet'],
  noOrdersHelp: ['ការបញ្ជាទិញថ្មី និងស្ថានភាពទូទាត់នឹងបង្ហាញនៅទីនេះ។', 'New orders and their payment status will appear here.'],
  browseApps: ['មើលកម្មវិធី', 'Browse apps'],
  quickActions: ['សកម្មភាពរហ័ស', 'Quick actions'],
  mainNavigation: ['ផ្ទាំងចម្បង', 'Main navigation'],
  loading: ['កំពុងផ្ទុក…', 'Loading…'],
  openChat: ['បើកសារ', 'Open chat'],
  open: ['កំពុងបើក', 'Open'],
  closed: ['បានបិទ', 'Closed'],
  confirmCloseThread: ['បិទការសន្ទនានេះ?', 'Close this conversation?'],
  backToStudio: ['ត្រឡប់ទៅផ្ទាំងផ្សាយដំណឹង', 'Back to Studio'],
  studioUploading: ['កំពុងផ្ទុកវីដេអូ…', 'Uploading video…'],
  invoicePaid: ['ការទូទាត់បានជោគជ័យ។', 'Payment successful.'],
  invoicePending: ['កំពុងរង់ចាំការបញ្ជាក់ពី Telegram។', 'Waiting for Telegram to confirm payment.'],
  invoiceCancelled: ['បានបោះបង់ការទូទាត់។', 'Payment cancelled.'],
  botUpdates: ['ផ្ទាំងផ្សព្វផ្សាយ', 'Marketing Studio'],
  studioRecipient: ['គោលដៅសារ', 'Destination'],
  studioContent: ['មាតិកាដំណឹង', 'Message content'],
  studioGroup: ['ក្រុមលក់ប្រើសម្រាប់សំណើ និងការងារផ្ទៃក្នុង។', 'The sales group handles requests and internal work.'],
  studioChannelDesc: ['បង្ហោះប្រកាសមួយក្នុង Channel', 'Publish one post in a channel'],
  studioSubsDesc: ['ផ្ញើសារផ្ទាល់ទៅអ្នកដែលជាវផលិតផល', 'Send private bot messages to product subscribers'],
  studioTestDesc: ['ផ្ញើទៅ Bot Chat របស់ Owner តែម្នាក់', 'Send only to the owner’s bot chat'],
  studioChannelTarget: ['Channel សម្រាប់ផ្សាយ', 'Channel to publish to'],
  studioChannelDefault: ['ទុកទទេដើម្បីប្រើ Channel ដែលបានភ្ជាប់។', 'Leave blank to use the configured channel.'],
  studioCTA: ['តំណប៊ូតុងបើក Channel (ជាជម្រើស)', 'Open channel button link (optional)'],
  studioVideo: ['វីដេអូ', 'Video'],
  studioCaption: ['អត្ថបទភ្ជាប់', 'Caption'],
  studioVideoURL: ['តំណ MP4 ផ្ទាល់', 'Direct MP4 link'],
  studioVideoFile: ['ជ្រើសឯកសារ MP4', 'Choose MP4 file'],
  studioVideoNote: ['រហូតដល់ 20 MB។ ពេលមើលជាមុន Bot នឹងផ្ទុកឯកសារទៅ Chat ផ្ទាល់របស់អ្នក។', 'Up to 20 MB. Opening the preview uploads the file to your private bot chat.'],
  studioVideoAttached: ['បានភ្ជាប់ឯកសារវីដេអូ', 'Uploaded video attached'],
  studioMediaLimit: ['អត្ថបទភ្ជាប់អាចមានរហូតដល់ ៩៥០ តួអក្សរ។', 'Captions can include up to 950 characters.'],
  studioConfirm: ['បញ្ជាក់ការផ្ញើទៅ', 'Confirm sending to'],
  studioNext: ['ពិនិត្យមុនផ្ញើ', 'Review before sending'],
  update_channel_changed: ['Channel បានផ្លាស់ប្តូរ។ សូមពិនិត្យម្តងទៀត។', 'The channel changed. Review the destination again.'],
  update_video_invalid: ['ជ្រើសឯកសារ MP4 ឬប្រើតំណ HTTPS ទៅ MP4។', 'Choose an MP4 file or use a direct HTTPS MP4 link.'],
  update_video_size: ['វីដេអូលើស 20 MB។ សូមជ្រើសឯកសារតូចជាងនេះ។', 'The video exceeds 20 MB. Choose a smaller file.'],
  update_video_busy: ['កំពុងផ្ទុកវីដេអូមួយទៀត។ សូមរង់ចាំបន្តិច។', 'Another video is uploading. Try again shortly.'],
  update_video_upload: ['ផ្ទុកវីដេអូមិនបាន។ សូមបើក Bot Chat ចុច Start ហើយសាកម្តងទៀត។', 'Could not upload. Open the bot chat, tap Start and retry.'],
  sendUpdate: ['ផ្ញើដំណឹងឥឡូវនេះ', 'Send update now'],
  manageUpdates: ['គ្រប់គ្រងការទទួលដំណឹង', 'Manage product updates'],
  updateHelp: ['ជ្រើសផលិតផល និងកន្លែងផ្ញើ រួចមើលសារជាមុន។', 'Choose a product and a destination, then preview your update.'],
  updateTo: ['ផ្ញើទៅ', 'Send to'],
  updateSubscribers: ['អ្នកជាវដំណឹងផលិតផល', 'Product subscribers'],
  updateChannel: ['Telegram Channel', 'Telegram channel'],
  updateAllProducts: ['ជ្រើសផលិតផលទាំងអស់', 'Select all products'],
  updateChooseProducts: ['សូមធីកផលិតផលយ៉ាងតិចមួយ។', 'Select at least one product.'],
  updateChannelLink: ['តំណ Telegram Channel (ជាជម្រើស)', 'Telegram channel link (optional)'],
  updateOpenChannel: ['បើក Channel', 'Open channel'],
  updateChannelDestinationHint: ['តំណសាធារណៈកំណត់ Channel ដែល Bot នឹងផ្សាយទៅ។ សម្រាប់តំណអញ្ជើញឯកជន ការផ្សាយប្រើ Channel ដែលបានកំណត់ក្នុងប្រព័ន្ធ។', 'A public link sets the channel to publish to. Private invite links use the channel configured for the bot.'],
  updateChannelSubscriberHint: ['ភ្ជាប់ប៊ូតុងបើក Channel ជាមួយសារដែលផ្ញើទៅអ្នកជាវ។', 'Attach an Open channel button to the message sent to subscribers.'],
  updateFormat: ['ទម្រង់ដំណឹង', 'Update format'],
  updateText: ['អត្ថបទ', 'Text only'],
  updateBanner: ['រូបបដា Dalin Mini Apps', 'Dalin Mini Apps banner'],
  updateBannerLimit: ['សារជាមួយរូបបដាអាចមានរហូតដល់ ៩៥០ តួអក្សរ។', 'Messages with a banner can include up to 950 characters.'],
  updateTest: ['ផ្ញើសាកមកខ្ញុំ', 'Send test to me'],
  updateTestStatus: ['សារសាកល្បង', 'Test message'],
  updateTestHelp: ['បើក Chat របស់ Bot ហើយចុច Start ដើម្បីទទួលសារសាកល្បង។', 'Open the bot chat and tap Start to receive the test message.'],
  updateCompose: ['សរសេរដំណឹងថ្មី', 'Compose an update'],
  updateHistory: ['ប្រវត្តិដំណឹង', 'Update history'],
  updateRecipients: ['អ្នកទទួលដំណឹង', 'Recipients'],
  updateSent: ['ផ្ញើបាន', 'Sent'],
  updateFailed: ['ផ្ញើមិនបាន', 'Failed'],
  updateSkipped: ['បានរំលង', 'Skipped'],
  updateUncertain: ['មិនអាចបញ្ជាក់', 'Unconfirmed'],
  updateRemaining: ['កំពុងរង់ចាំ', 'Pending'],
  updateComplete: ['បានដំណើរការរួច', 'Completed'],
  updateQueued: ['បានដាក់ក្នុងជួរផ្ញើ។', 'Added to the delivery queue.'],
  updateSubscribeLink: ['បើក Bot ដើម្បីទទួលដំណឹង', 'Open bot to subscribe'],
  updateCopyInvite: ['ចម្លងតំណអញ្ជើញ', 'Copy subscription link'],
  updateInviteCopied: ['បានចម្លងតំណ។', 'Link copied.'],
  updateCount: ['ពិនិត្យចំនួនអ្នកទទួលឡើងវិញ', 'Refresh recipient count'],
  updateSubscribeHint: ['ក្នុង Bot ចុច Start រួចចុច «ទទួលដំណឹង»។ ត្រឡប់មកពិនិត្យចំនួនអ្នកទទួលឡើងវិញ។', 'In the bot, tap Start, then Subscribe. Return here and refresh the recipient count.'],
  updateNoAudience: ['មិនទាន់មានអ្នកជ្រើសទទួលដំណឹងសម្រាប់ផលិតផលនេះទេ។', 'This product has no subscribers yet.'],
  updateChanged: ['ចំនួនអ្នកទទួលបានផ្លាស់ប្តូរ។ សូមបើកប្រវត្តិដំណឹង រួចមើលសារម្តងទៀត។', 'The recipient count changed. Reopen the draft from Update history.'],
  allRecords: ['មើលទាំងអស់', 'View all'],
  shop: ['ស្វែងរក', 'Discover'], owner: ['ម្ចាស់ហាង', 'Owner'], messages: ['សារ', 'Messages'],
  orders: ['ការបញ្ជាទិញ', 'Orders'], title: ['កម្មវិធីរបស់យើង', 'Our Mini Apps'],
  intro: ['ជ្រើសកម្មវិធីសម្រាប់អាជីវកម្មរបស់អ្នក។', 'Choose an app for your business.'],
  contact: ['ជជែកជាមួយអ្នកលក់', 'Chat with sales'], details: ['មើលលម្អិត', 'View details'],
  openTrial: ['ព័ត៌មានសាកល្បងក្នុង Bot', 'Trial details in chat'],
  requests: ['សំណើសាកល្បងរបស់ខ្ញុំ', 'My trial requests'], close: ['បិទ', 'Close'],
  preview: ['មើលជាមុន', 'Preview'], publish: ['ផ្សាយទៅ Channel', 'Publish to channel'],
  products: ['ផលិតផល', 'Products'], promos: ['ប្រូម៉ូសិន', 'Promotions'],
  add: ['បន្ថែមផលិតផល', 'Add product'], edit: ['កែព័ត៌មាន', 'Edit'],
  hide: ['លាក់ពីហាង', 'Hide from shop'], restore: ['ដាក់លក់', 'Publish product'],
  draft: ['ព្រាង', 'Draft'], live: ['កំពុងលក់', 'Published'], hidden: ['បានលាក់', 'Hidden'],
  name: ['ឈ្មោះផលិតផល', 'Product name'], key: ['លេខកូដផលិតផល', 'Product key'],
  km: ['ពិពណ៌នាខ្មែរ', 'Khmer description'], en: ['ពិពណ៌នាអង់គ្លេស', 'English description'],
  image: ['តំណរូបភាព HTTPS', 'HTTPS image URL'], trial: ['តំណសាកល្បង HTTPS', 'HTTPS trial URL'],
  starsPrice: ['តម្លៃ Stars សម្រាប់ ១ ខែ', 'Stars price for one month'],
  webPrice: ['តម្លៃ USD សម្រាប់ហាង Web', 'USD price for web shop'],
  state: ['ស្ថានភាព', 'Status'], save: ['រក្សាទុក', 'Save'],
  stars: ['Stars / ខែ', 'Stars / month'], buy: ['ទិញដោយ Stars', 'Buy with Stars'],
  company: ['ឈ្មោះក្រុមហ៊ុន', 'Company name'],
  sendInvoice: ['ផ្ញើវិក្កយបត្រ', 'Send invoice'], sentInvoice: ['បើក Telegram Chat ដើម្បីមើលវិក្កយបត្រ។', 'Open the bot chat to see the invoice.'],
  chatText: ['សរសេរសារ', 'Write a message'], send: ['ផ្ញើ', 'Send'],
  empty: ['មិនទាន់មានកំណត់ត្រា។', 'No records yet.'],
  closeThread: ['បិទការសន្ទនា', 'Close conversation'],
  refresh: ['ធ្វើបច្ចុប្បន្នភាព', 'Refresh'],
  openBot: ['សូមបើកតាមប៊ូតុង «មើលផលិតផល» ក្នុង Telegram Bot។', 'Open this from the View products button in the Telegram bot.'],
  expired: ['សូមបិទ ហើយបើក Mini App ឡើងវិញ។', 'Close and reopen the Mini App.'],
  failed: ['មានបញ្ហា។ សូមសាកម្តងទៀត។', 'Something went wrong. Please try again.'],
  saved: ['បានរក្សាទុក។', 'Saved.'], sent: ['បានផ្ញើ។', 'Sent.'], busy: ['កំពុងដំណើរការ…', 'Working…'],
  promoAdd: ['បង្កើតប្រូម៉ូសិន', 'New promotion'], promoPrice: ['តម្លៃពិសេស (Stars)', 'Sale price (Stars)'],
  promoDate: ['ថ្ងៃផុតកំណត់ (ម៉ោងកម្ពុជា)', 'End date (Cambodia time)'],
  promoVideo: ['តំណវីដេអូ MP4 (ជាជម្រើស)', 'MP4 video URL (optional)'],
  promoNote: ['សារបន្ថែម', 'Additional note'], sale: ['តម្លៃប្រូម៉ូសិន', 'Sale price'],
  queued: ['កំពុងរង់ចាំផ្សាយ', 'Queued'], sending: ['កំពុងផ្សាយ', 'Publishing'],
  published: ['បានផ្សាយ', 'Published'], ended: ['បានបញ្ចប់', 'Ended'],
  endPromo: ['បញ្ចប់ប្រូម៉ូសិន', 'End promotion'], confirmEnd: ['បញ្ចប់តម្លៃពិសេសនេះ?', 'End this sale price?'], uncertain: ['ត្រូវពិនិត្យប្រកាសក្នុង Channel', 'Check the channel for the post'],
  pending: ['រង់ចាំទូទាត់', 'Awaiting payment'], paid: ['បានបង់ · រង់ចាំបើកសិទ្ធិ', 'Paid · awaiting access'],
  delivered: ['បានបើកសិទ្ធិ', 'Access activated'], refunded: ['បានសងប្រាក់', 'Refunded'],
  refund_pending: ['កំពុងសងប្រាក់', 'Refund pending'], refund_failed: ['ការសងប្រាក់បរាជ័យ', 'Refund failed'], review: ['ត្រូវពិនិត្យ', 'Needs review'],
  fulfill: ['កត់ថាបានបើកសិទ្ធិ', 'Mark access activated'], refund: ['សង Stars', 'Refund Stars'],
  confirmFulfill: ['អ្នកបានបើកសិទ្ធិជូនក្រុមហ៊ុនក្នុងកម្មវិធីពិតរួចហើយមែនទេ?', 'Have you already activated access for this company in the actual product?'],
  confirmRefund: ['សង Stars សម្រាប់ការបញ្ជាទិញនេះ?', 'Refund the Stars for this order?'],
};
const errors = {
  presentation_invalid:dictionary.presentation_invalid,
  finance_invalid:dictionary.finance_invalid,finance_duplicate:dictionary.finance_duplicate,finance_conflict:dictionary.finance_conflict,finance_balance:dictionary.finance_balance,
  developer_invalid:dictionary.developer_invalid,developer_conflict:dictionary.developer_conflict,developer_not_approved:dictionary.developer_not_approved,developer_checkout_disabled:dictionary.developer_checkout_disabled,
  review_not_eligible: dictionary.review_not_eligible,
  review_invalid: dictionary.review_invalid,
  review_conflict: dictionary.review_conflict,
  platform_link_invalid: dictionary.platform_link_invalid,
  subscription_date_invalid: dictionary.subscription_date_invalid,
  update_no_audience: dictionary.updateNoAudience,
  update_invalid: ['សូមពិនិត្យផលិតផល តំណ Telegram Channel និងប្រវែងសារ។', 'Check the products, Telegram channel link, and message length.'],
  update_unavailable: ['សេចក្តីព្រាងនេះលែងអាចផ្ញើបាន។ សូមបង្កើតសារថ្មី។', 'This draft can no longer be sent. Compose a new update.'],
  update_audience_changed: dictionary.updateChanged,
  promo_stale: ['មានប្រូម៉ូសិនសកម្ម ឬតម្លៃដើមបានផ្លាស់ប្តូរ។', 'An offer is active or the original price has changed.'],
  promo_active: ['មានប្រូម៉ូសិនសកម្មសម្រាប់ផលិតផលនេះ។', 'This product has an active promotion.'],
  promo_invalid: ['តម្លៃពិសេសត្រូវតិចជាងតម្លៃដើម និងមានថ្ងៃផុតកំណត់ត្រឹមត្រូវ។', 'Use a sale price below the regular price and a valid end date.'],
  channel_unconfigured: ['សូមភ្ជាប់ Telegram Channel មុនផ្សាយ។', 'Configure the Telegram channel first.'],
  product_conflict: ['ទិន្នន័យបានផ្លាស់ប្តូរ។ សូមបើកផលិតផលឡើងវិញ។', 'The product changed. Reopen it and try again.'],
  product_invalid: ['សូមពិនិត្យឈ្មោះ ព័ត៌មាន តម្លៃ និងតំណ HTTPS។', 'Check the name, descriptions, prices and HTTPS links.'],
  order_pending: ['មានការបញ្ជាទិញកំពុងដំណើរការ។ សូមមើលផ្ទាំងការបញ្ជាទិញ។', 'An order is in progress. Check Orders.'],
  checkout_disabled: ['ផលិតផលនេះមិនទាន់អាចទូទាត់បាន។', 'Checkout is unavailable for this product.'],
  thread_closed: ['ការសន្ទនានេះបានបិទ។', 'This conversation has been closed.'],
  company_required: ['សូមបញ្ចូលឈ្មោះក្រុមហ៊ុន។', 'Enter a company name.'],
};
const state = { lang: 'km', session: undefined, currentFilter: undefined, workspace:'customer' };
let router;
function installNavigation(render) { router = render; }
function navigate(...args) { return router(...args); }
const t = key => (dictionary[key] || [key, key])[state.lang === 'en' ? 1 : 0];
const msg = key => errors[key]?.[state.lang === 'en' ? 1 : 0] || t(dictionary[key] ? key : 'failed');
function element(tag, text, cls) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function pageHeading(title, description, action) {
  const header = element('header', undefined, 'shop-page-heading');
  const copy = element('div');
  copy.append(element('h1', t(title)), element('p', t(description)));
  header.append(copy);
  if (action) header.append(action);
  return header;
}

function emptyState(title, description, action) {
  const block = element('section', undefined, 'shop-empty');
  block.append(element('h2', t(title)), element('p', t(description)));
  if (action) block.append(action);
  return block;
}

function show(key) {
  const local=dialog.open ? dialog.querySelector('.sheet-feedback') : null;
  const target=local||status;
  if(local){status.hidden=true;status.textContent='';}
  target.hidden=!key;target.textContent=key?msg(key):'';
}
function button(label, call, primary = false) {
  const item = element('button', t(label), primary ? 'primary' : '');
  item.type = 'button';
  item.onclick = async () => {
    if (primary || label === 'close') haptic();
    item.disabled = true;
    try { await call(); } catch (error) { show(error.message); }
    finally { item.disabled = false; }
  };
  return item;
}
const requests = new Map();
async function api(action, fields = {}, change = false) {
  if (['shop-orders','shop-threads','shop-thread','shop-message','shop-close-thread'].includes(action)) fields={...fields,scope:state.workspace==='customer'||state.workspace==='developer'?'own':'staff'};
  const key = change ? JSON.stringify([action, fields]) : '';
  let requestId = requests.get(key);
  if (change && !requestId) {
    if (requests.size >= 100) requests.delete(requests.keys().next().value);
    requestId = crypto.randomUUID();
    requests.set(key, requestId);
  }
  const response = await fetch('api', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData: tg.initData, action, ...fields, requestId }),
    signal: AbortSignal.timeout(12_000),
  });
  const answer = await response.json();
  if (key && (response.ok || response.status < 500)) requests.delete(key);
  if (!response.ok) throw new Error(response.status === 401 ? 'expired' : answer.error || 'failed');
  return answer;
}
function sheet(title) {
  const body = element('section', undefined, 'shop-surface shop-sheet');
  const header = element('div', undefined, 'shop-sheet-head');
  const h = element('h2', t(title));
  h.id = 'shop-dialog-title';
  header.append(h, button('close', () => dialog.close()));
  const feedback=element('p',undefined,'sheet-feedback');feedback.hidden=true;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
  body.append(header,feedback);
  body.dataset.sheet = title;
  dialog.replaceChildren(body);
  if (!dialog.open) {
    dialog.showModal();
    haptic();
    dialog.dispatchEvent(new Event('shop:opened'));
  }
  return body;
}
function badge(key) {
  return element('span', t(key), 'shop-badge' + (['open', 'live', 'paid', 'delivered', 'published', 'subscription_current'].includes(key) ? ' good' : ''));
}
function field(key, name, options = {}) {
  const wrap = element('label', t(key));
  const input = element(options.tag || 'input');
  input.name = name;
  for (const [prop, value] of Object.entries(options)) {
    if (prop !== 'tag' && prop !== 'value') input[prop] = value;
  }
  if (input.type !== 'file') input.value = options.value ?? '';
  wrap.append(input);
  return wrap;
}
function formButton(form, key, call, busyKey = 'busy') {
  const send = element('button', t(key), 'primary');
  send.type = 'submit';
  const actions = element('div', undefined, 'shop-actions'), feedback = element('small', undefined, 'shop-form-status');
  feedback.setAttribute('role', 'status');
  actions.append(send);
  form.append(actions, feedback);
  form.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    send.disabled = true;
    haptic();
    const data = Object.fromEntries(new FormData(form));
    feedback.textContent = t(typeof busyKey === 'function' ? busyKey(data) : busyKey);
    try { await call(data); feedback.textContent = ''; }
    catch (error) { feedback.textContent = msg(error.message); }
    finally { send.disabled = false; }
  };
}
const dateFormat = time => new Intl.DateTimeFormat(state.lang, {
  timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short',
}).format(time);
bindDialog(dialog);
export { marketCategories, state, tg, root, dialog, language, t, msg, api, element, button, sheet, badge, field, formButton, show,
  pageHeading, emptyState, dateFormat, installNavigation, navigate, confirmAction };
