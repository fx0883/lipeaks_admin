/**
 * 积分体系与会员成长模型类型定义
 */

export interface UserLevel {
  id: number;
  level_name: string;
  level_code: string;
  level_order: number;
  min_points: number;
  max_points?: number | null;
  permissions?: Record<string, any>;
  quota_config?: Record<string, any>;
  level_color: string;
  level_icon?: string;
  is_default: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UserTypeTag {
  id: number;
  tenant?: number | null;
  application?: number | null;
  application_name?: string | null;
  scope_key?: string;
  tag_name: string;
  tag_code: string;
  tag_type: 'vip' | 'enterprise' | 'education' | 'developer' | 'partner' | 'trial' | 'custom';
  tag_color: string;
  tag_icon?: string;
  tag_description?: string;
  permission_modifiers?: Record<string, any>;
  quota_modifiers?: Record<string, any>;
  feature_grants_json?: VipFeatureGrantEntry[];
  points_multiplier?: string | number;
  price_config?: Record<string, any>;
  default_duration_days?: number | null;
  max_duration_days?: number | null;
  tag_level?: number;
  is_active?: boolean;
  is_assignable?: boolean;
  requires_payment?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface VipFeatureGrantEntry {
  feature_code: string;
  is_enabled?: boolean;
  quota_limit?: number | null;
  quota_period?: string | null;
  quota_multiplier?: number | null;
  params_json?: Record<string, any>;
}

export interface TenantUserProfile {
  id: number;
  member: number;
  member_name?: string;
  member_email?: string;
  tenant: number;
  total_points: number;
  available_points: number;
  current_level?: number | null;
  current_level_name?: string;
  level_updated_at?: string;
  points_earned_total: number;
  points_spent_total: number;
  points_expired_total: number;
  points_multiplier: string | number;
  is_points_enabled: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TenantUserPoints {
  id: number;
  tenant_user_profile: number;
  member?: number;
  member_name?: string;
  point_type: 'earn' | 'spend' | 'expire' | 'adjust';
  category: string;
  subcategory?: string;
  points: number;
  balance_before: number;
  balance_after: number;
  earned_at?: string;
  expires_at?: string;
  operation_reason?: string;
  status: 'active' | 'expired' | 'cancelled' | 'adjusted';
}

export interface TenantUserTypeTag {
  id: number;
  member: number;
  member_name?: string;
  tag: number;
  tag_name?: string;
  tag_code?: string;
  tag_color?: string;
  granted_at: string;
  expires_at: string;
  status: 'active' | 'expired' | 'suspended' | 'cancelled' | 'grace_period';
}

export interface PointsStatistics {
  total_points_issued?: number;
  total_points_available?: number;
  total_profiles?: number;
  active_members_count?: number;
  level_distribution?: Array<{
    level_name: string;
    level_code: string;
    count: number;
    color?: string;
  }>;
}

export interface PointsQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  member?: number;
  point_type?: string;
  category?: string;
  status?: string;
}

export interface ApplicationUserLevel {
  id: number;
  tenant?: number;
  application: number;
  application_name?: string;
  application_code?: string;
  level_name: string;
  level_code: string;
  level_order: number;
  min_points: number;
  max_points?: number | null;
  icon?: string;
  icon_url?: string;
  level_color: string;
  level_description?: string;
  permissions?: Record<string, any>;
  quota_config?: Record<string, any>;
  points_multiplier?: string | number;
  badge_config?: Record<string, any>;
  allow_auto_downgrade?: boolean;
  is_active: boolean;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AppUserPointsAccount {
  id: number;
  tenant_user_profile?: number;
  tenant?: number;
  application: number;
  application_name?: string;
  application_code?: string;
  member: number;
  member_username?: string;
  member_email?: string;
  total_points: number;
  available_points: number;
  points_earned_total: number;
  points_spent_total: number;
  current_level?: number | null;
  current_level_info?: {
    id: number;
    level_name: string;
    level_code: string;
    level_order: number;
    level_color: string;
    icon?: string;
  } | null;
  level_updated_at?: string;
  is_enabled: boolean;
  last_points_update?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CheckinLadderItem {
  day: number;
  points: number;
  label?: string;
}

export interface CheckinConfig {
  id?: number;
  tenant?: number;
  application: number | null;
  application_name?: string;
  application_code?: string;
  name: string;
  cycle_days: number;
  cycle_mode: 'repeat' | 'cap';
  reward_ladder: CheckinLadderItem[];
  allow_recheckin: boolean;
  recheckin_cost: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UserCheckinStreak {
  id: number;
  tenant?: number;
  application?: number | null;
  application_name?: string;
  member: number;
  member_username?: string;
  member_email?: string;
  current_streak: number;
  max_streak: number;
  total_days: number;
  last_checkin_date?: string | null;
  has_checked_in_today?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UserCheckinRecord {
  id: number;
  tenant?: number;
  application?: number | null;
  application_name?: string;
  member: number;
  member_username?: string;
  member_email?: string;
  checkin_date: string;
  streak_day: number;
  reward_points: number;
  is_recheckin: boolean;
  extra_data?: Record<string, any>;
  created_at?: string;
}

// ==========================================
// 多应用成长 / 权益 / 成就 / 规则 / 应用级VIP 类型
// ==========================================

export type QuotaPeriodType = 'none' | 'daily' | 'weekly' | 'monthly' | 'lifetime';

export interface AppGrowthConfig {
  id?: number;
  tenant?: number;
  application: number;
  application_name?: string;
  application_code?: string;
  is_growth_enabled: boolean;
  blueprint_code?: string;
  timezone: string;
  level_calc_mode: 'total_points' | 'available_points' | 'manual_only';
  allow_auto_downgrade: boolean;
  accept_tenant_vip_tags: boolean;
  points_expire_days?: number | null;
  config_version?: number;
  extra_config?: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface GrowthBlueprintSummary {
  blueprint_code: string;
  name: string;
  description: string;
  timezone: string;
  counts: {
    features: number;
    levels: number;
    entitlements: number;
    achievements: number;
    points_rules: number;
    vip_tags: number;
  };
}

export interface AppFeatureDefinition {
  id?: number;
  tenant?: number;
  application: number;
  application_name?: string;
  feature_code: string;
  feature_name: string;
  category: 'content' | 'capability' | 'quota' | 'ui' | 'media' | 'api';
  feature_type: 'boolean' | 'quota' | 'tier' | 'resource_unlock';
  description?: string;
  default_enabled: boolean;
  default_quota_limit?: number | null;
  default_quota_period: QuotaPeriodType;
  default_params_json?: Record<string, any>;
  prerequisites_json?: Record<string, any>;
  upgrade_hint_template?: string;
  sort_order: number;
  is_active: boolean;
  is_visible_to_member: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AppLevelEntitlement {
  id?: number;
  tenant?: number;
  application: number;
  level: number;
  level_name?: string;
  level_code?: string;
  level_order?: number;
  feature: number;
  feature_code?: string;
  feature_name?: string;
  is_enabled: boolean;
  quota_limit?: number | null;
  quota_period?: QuotaPeriodType | null;
  params_json?: Record<string, any>;
  display_summary?: string;
}

export interface AppMemberVipAssignment {
  id: number;
  tenant: number;
  application: number;
  application_name?: string;
  scope_key: string;
  app_account?: number | null;
  member: number;
  member_username: string;
  member_email?: string;
  tag: number;
  tag_name: string;
  tag_code: string;
  tag_type: string;
  tag_color: string;
  granted_at: string;
  granted_by_id?: number | null;
  grant_reason?: string;
  grant_method: string;
  expires_at?: string | null;
  original_duration_days?: number | null;
  extended_days?: number;
  renewal_count?: number;
  is_active: boolean;
  status: 'active' | 'expired' | 'suspended' | 'cancelled' | 'grace_period';
  notes?: string;
  days_remaining?: number | null;
}

export interface AchievementEntitlementGrantItem {
  feature_code: string;
  grant_mode: 'enable' | 'disable' | 'quota_override' | 'quota_bonus' | 'params_override';
  quota_value?: number | null;
  quota_period?: string | null;
  duration_days?: number | null;
  params_json?: Record<string, any>;
}

export interface AppAchievementDefinition {
  id?: number;
  tenant?: number;
  application: number;
  application_name?: string;
  code: string;
  name: string;
  description?: string;
  icon?: string;
  icon_url?: string;
  badge_color: string;
  category: 'onboarding' | 'habit' | 'mastery' | 'creation' | 'social' | 'special';
  rule_type: 'event_count' | 'event_distinct_target' | 'streak_days' | 'total_points' | 'level_reached' | 'manual';
  trigger_event_type?: string;
  trigger_filter_json?: Record<string, any>;
  target_value: number;
  is_repeatable: boolean;
  max_completions: number;
  reward_points: number;
  entitlement_grants_json?: AchievementEntitlementGrantItem[];
  is_hidden: boolean;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface MemberAppAchievement {
  id: number;
  tenant: number;
  application: number;
  member: number;
  member_username: string;
  member_email?: string;
  achievement: number;
  achievement_code: string;
  achievement_name: string;
  target_value: number;
  badge_color: string;
  reward_points: number;
  status: 'in_progress' | 'unlocked';
  current_value: number;
  completion_count: number;
  first_unlocked_at?: string | null;
  last_unlocked_at?: string | null;
  updated_at?: string;
}

export interface AppPointsRule {
  id?: number;
  tenant?: number;
  application: number;
  application_name?: string;
  rule_code: string;
  name: string;
  event_type: string;
  event_filter_json?: Record<string, any>;
  points_delta: number;
  apply_multiplier: boolean;
  max_times_per_day?: number | null;
  max_times_total?: number | null;
  daily_points_cap?: number | null;
  dedup_by_target: boolean;
  min_level_order?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  priority: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface MemberAppEntitlementGrant {
  id?: number;
  tenant?: number;
  application: number;
  member: number;
  member_username?: string;
  feature: number;
  feature_code?: string;
  feature_name?: string;
  source_type: 'achievement' | 'admin_manual' | 'vip_tag' | 'purchase' | 'promo';
  source_key?: string;
  grant_mode: 'enable' | 'disable' | 'quota_override' | 'quota_bonus' | 'params_override';
  quota_value?: number | null;
  quota_period?: string | null;
  params_json?: Record<string, any>;
  effective_from?: string;
  expires_at?: string | null;
  status: 'active' | 'expired' | 'revoked';
  reason?: string;
  created_at?: string;
}

export interface MemberAppQuotaUsage {
  id: number;
  tenant: number;
  application: number;
  member: number;
  member_username: string;
  member_email?: string;
  bucket_key: string;
  bucket_label: string;
  period_type: 'daily' | 'weekly' | 'monthly' | 'lifetime';
  period_key: string;
  used_count: number;
  used_points: number;
  last_used_at: string;
}

export interface ResolvedFeatureState {
  feature_id: number;
  feature_code: string;
  feature_name: string;
  feature_type: string;
  is_enabled: boolean;
  quota_limit?: number | null;
  quota_period?: string | null;
  used?: number;
  remaining?: number | null;
  reset_at?: string | null;
  params?: Record<string, any>;
  sources: string[];
}

export interface EffectiveEntitlementSnapshot {
  tenant_id: number;
  application_id: number;
  member_id?: number;
  is_growth_enabled?: boolean;
  timezone?: string;
  versions?: { config_version: number; entitlement_version: number };
  points?: { total_points: number; available_points: number };
  level?: { id: number; level_name: string; level_code: string; level_order: number; level_color: string } | null;
  simulated_level?: { id: number; level_name: string; level_code: string } | null;
  active_vip_tags?: Array<{ id: number; tag_name: string; tag_code: string; expires_at?: string | null }>;
  active_grants?: Array<{ id: number; feature_code: string; grant_mode: string; source_type: string; expires_at?: string | null; reason?: string }>;
  features: Record<string, ResolvedFeatureState>;
}


