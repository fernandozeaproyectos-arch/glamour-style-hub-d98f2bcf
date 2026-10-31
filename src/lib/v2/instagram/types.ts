export interface Delivery {
  container?: string;
  media?: string;
  permalink?: string;
  publishing?: boolean;
  published?: boolean;
}
export interface InstagramJob {
  id: string;
  article_id: string | null;
  account_username: string;
  caption: string;
  status: string;
  last_error: string | null;
  created_at: string;
  article_snapshot: {
    id: string;
    title: string;
    lead: string | null;
    slug: string;
    image_url: string;
    category_id: string | null;
  };
  feed_state: Delivery;
  story_state: Delivery;
  asset_feed: string | null;
  asset_story: string | null;
}
export interface MetaResult {
  id?: string;
  user_id?: string;
  username?: string;
  status_code?: string;
  permalink?: string;
}
export interface MetaToken {
  access_token: string;
  user_id?: number | string;
  expires_in?: number;
}
