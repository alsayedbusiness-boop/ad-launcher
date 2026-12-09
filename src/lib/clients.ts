const FIELDS = ["name", "ad_account_id", "ad_account_name", "currency", "page_id", "page_name", "ig_user_id", "ig_username", "pixel_id", "drive_folder_id", "drive_folder_name", "defaults", "archived"];
export const pickClient = (b: any) => Object.fromEntries(Object.entries(b).filter(([k]) => FIELDS.includes(k)));
