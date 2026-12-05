import { describe, expect, it } from '@jest/globals';
import { activityTarget } from '@/src/features/notifications/utils/activityTarget';
import {
  clearActivityGuestKindCache,
  rememberActivityGuestKinds,
} from '@/src/features/notifications/utils/activityGuestKindCache';
import { anomalyRoute, metadataId } from '@/src/features/notifications/utils/notificationDetail';
import type { UserRolesType } from '@/src/shared/types/general';

const ID = '6f1c2a9e-4b7d-4c1a-9e2f-3a5b7c9d1e2f';
const ADMINS: UserRolesType[] = ['admin', 'primary_admin', 'root'];
const NON_ADMINS: UserRolesType[] = ['resident', 'security', 'guest', null];
const ALL_ROLES: UserRolesType[] = [...ADMINS, ...NON_ADMINS];
// Push data is stringified server-side, so a missing id can arrive as any of these.
const MISSING = [undefined, null, '', '  ', 'None', 'null', 'undefined'];

describe('metadataId', () => {
  it('reads and trims the id', () => {
    expect(metadataId({ incident_id: ID }, 'incident_id')).toBe(ID);
    expect(metadataId({ incident_id: ` ${ID} ` }, 'incident_id')).toBe(ID);
  });

  it('treats stringified nulls and missing metadata as no id', () => {
    for (const value of MISSING) {
      expect(metadataId({ incident_id: value }, 'incident_id')).toBeNull();
    }
    expect(metadataId(null, 'incident_id')).toBeNull();
    expect(metadataId(undefined, 'incident_id')).toBeNull();
  });
});

describe('activityTarget', () => {
  it('leaves the anomaly target unchanged for every role', () => {
    for (const metadata of [{ prediction_result_id: ID }, { prediction_result_id: 'None' }, null]) {
      for (const role of ALL_ROLES) {
        expect(activityTarget('SPATIAL_ANOMALY_DETECTED', metadata, role)).toEqual({
          href: anomalyRoute(metadata),
          label: 'View anomaly',
        });
      }
    }
  });

  describe('INCIDENT_REPORT_FILED', () => {
    it('opens the report for admin roles', () => {
      for (const role of ADMINS) {
        expect(activityTarget('INCIDENT_REPORT_FILED', { incident_id: ID }, role)).toEqual({
          href: { pathname: '/admin/report/[id]', params: { id: ID } },
          label: 'View report',
        });
      }
    });

    it('falls back to the report list without an id', () => {
      for (const value of MISSING) {
        expect(activityTarget('INCIDENT_REPORT_FILED', { incident_id: value }, 'admin')).toEqual({
          href: { pathname: '/admin/report', params: { returnTo: '/admin' } },
          label: 'View report',
        });
      }
    });

    it('has no target for other roles', () => {
      for (const role of NON_ADMINS) {
        expect(activityTarget('INCIDENT_REPORT_FILED', { incident_id: ID }, role)).toBeNull();
      }
      expect(activityTarget('INCIDENT_REPORT_FILED', { incident_id: ID }, undefined)).toBeNull();
    });
  });

  describe('EDIT_REQUEST_PENDING', () => {
    it('opens the request for admin roles', () => {
      for (const role of ADMINS) {
        expect(activityTarget('EDIT_REQUEST_PENDING', { request_id: ID }, role)).toEqual({
          href: { pathname: '/admin/edit-requests/[requestId]', params: { requestId: ID } },
          label: 'View request',
        });
      }
    });

    it('falls back to the request list without an id', () => {
      expect(activityTarget('EDIT_REQUEST_PENDING', { request_id: 'None' }, 'root')).toEqual({
        href: '/admin/edit-requests',
        label: 'View request',
      });
    });

    it('has no target for other roles', () => {
      for (const role of NON_ADMINS) {
        expect(activityTarget('EDIT_REQUEST_PENDING', { request_id: ID }, role)).toBeNull();
      }
    });
  });

  describe('REGISTRATION_PENDING', () => {
    it('opens the registration request for admin roles', () => {
      for (const role of ADMINS) {
        expect(
          activityTarget('REGISTRATION_PENDING', { pending_registration_id: ID }, role)
        ).toEqual({
          href: { pathname: '/admin/registration-request', params: { id: ID } },
          label: 'View request',
        });
      }
    });

    it('falls back to the requests list without an id', () => {
      for (const value of MISSING) {
        expect(
          activityTarget('REGISTRATION_PENDING', { pending_registration_id: value }, 'admin')
        ).toEqual({
          href: '/admin/registration-requests',
          label: 'View request',
        });
      }
    });

    it('has no target for non-admin roles', () => {
      for (const role of NON_ADMINS) {
        expect(
          activityTarget('REGISTRATION_PENDING', { pending_registration_id: ID }, role)
        ).toBeNull();
      }
      expect(
        activityTarget('REGISTRATION_PENDING', { pending_registration_id: ID }, undefined)
      ).toBeNull();
    });
  });

  describe('GUEST_CODE_USED', () => {
    it("opens that guest code's history for residents and admins", () => {
      for (const role of ['resident', ...ADMINS] as UserRolesType[]) {
        expect(
          activityTarget('GUEST_CODE_USED', { code_id: 'abc123', visitor_name: 'Ada' }, role)
        ).toEqual({
          href: { pathname: '/code-history/[codeId]', params: { codeId: 'abc123', name: 'Ada' } },
          label: 'View guest history',
        });
      }
    });

    it('uses subordinate wording when the payload marks the visitor as subordinate', () => {
      expect(
        activityTarget(
          'GUEST_CODE_USED',
          { code_id: 'abc123', visitor_name: 'Ada', is_subordinate: 'true' },
          'resident'
        )
      ).toEqual({
        href: { pathname: '/code-history/[codeId]', params: { codeId: 'abc123', name: 'Ada' } },
        label: 'View subordinates history',
      });
    });

    it('uses subordinate wording when the notification copy says subordinate', () => {
      expect(
        activityTarget('GUEST_CODE_USED', { code_id: 'abc123', visitor_name: 'Ada' }, 'resident', {
          title: 'Subordinate code used',
          body: 'Your subordinate Ada was granted access.',
        })
      ).toEqual({
        href: { pathname: '/code-history/[codeId]', params: { codeId: 'abc123', name: 'Ada' } },
        label: 'View subordinates history',
      });
    });

    it('uses subordinate wording when the guest-book cache already knows the person', () => {
      clearActivityGuestKindCache();
      rememberActivityGuestKinds([
        {
          id: 'g1',
          guest_name: 'Jessy Doe',
          is_subordinate: true,
          is_deleted: false,
        } as never,
      ]);
      expect(
        activityTarget(
          'GUEST_CODE_USED',
          { code_id: 'abc123', visitor_name: 'Jessy Doe' },
          'resident'
        )
      ).toEqual({
        href: {
          pathname: '/code-history/[codeId]',
          params: { codeId: 'abc123', name: 'Jessy Doe' },
        },
        label: 'View subordinates history',
      });
      clearActivityGuestKindCache();
    });

    it('keeps guest wording when the copy does not mention subordinate', () => {
      expect(
        activityTarget('GUEST_CODE_USED', { code_id: 'abc123', visitor_name: 'Ada' }, 'resident', {
          title: 'Guest code used',
          body: 'Your guest Ada was granted access.',
        })
      ).toEqual({
        href: { pathname: '/code-history/[codeId]', params: { codeId: 'abc123', name: 'Ada' } },
        label: 'View guest history',
      });
    });

    it('omits a missing visitor name', () => {
      expect(
        activityTarget('GUEST_CODE_USED', { code_id: 'abc123', visitor_name: 'None' }, 'resident')
      ).toEqual({
        href: { pathname: '/code-history/[codeId]', params: { codeId: 'abc123' } },
        label: 'View guest history',
      });
    });

    it('falls back to the history list without a code', () => {
      for (const value of MISSING) {
        expect(activityTarget('GUEST_CODE_USED', { code_id: value }, 'resident')).toEqual({
          href: '/user/history',
          label: 'View guest history',
        });
      }
    });

    it('has no target for roles outside the resident tabs', () => {
      for (const role of ['security', 'guest', null] as UserRolesType[]) {
        expect(activityTarget('GUEST_CODE_USED', { code_id: 'abc123' }, role)).toBeNull();
      }
    });
  });

  it('sends a resident code scan to the access log for every role', () => {
    for (const role of ALL_ROLES) {
      expect(activityTarget('RESIDENT_CODE_USED', { code_id: 'xyz' }, role)).toEqual({
        href: '/profile/access-log',
        label: 'View history',
      });
    }
  });

  it('sends profile, device and security events to their screens for every role', () => {
    const cases: [string, string, string][] = [
      ['EDIT_REQUEST_REVIEWED', '/profile', 'View profile'],
      ['HOUSEHOLD_HEAD_ASSIGNED', '/profile', 'View profile'],
      ['HOUSEHOLD_TRANSFERRED', '/profile', 'View profile'],
      ['LOGIN_NEW_DEVICE', '/linked-devices', 'View devices'],
      ['SESSION_REVOKED', '/linked-devices', 'View devices'],
      ['PASSWORD_CHANGED', '/account-security', 'View security settings'],
      ['TWO_FA_ENABLED', '/account-security', 'View security settings'],
      ['TWO_FA_DISABLED', '/account-security', 'View security settings'],
      ['TWO_FA_RECOVERY_USED', '/account-security', 'View security settings'],
    ];
    for (const [type, href, label] of cases) {
      for (const role of ALL_ROLES) {
        expect(activityTarget(type, {}, role)).toEqual({ href, label });
      }
    }
  });

  describe('billing', () => {
    const SUBSCRIPTION = [
      'SUBSCRIPTION_PAYMENT_FAILED',
      'SUBSCRIPTION_GRACE_PERIOD',
      'SUBSCRIPTION_EXPIRED',
      'SUBSCRIPTION_RENEWAL_REMINDER',
    ];
    const AI_GRANT = [
      'AI_GRANT_RENEWAL_REMINDER',
      'AI_GRANT_GRACE_PERIOD',
      'AI_GRANT_EXPIRED',
      'AI_GRANT_PAYMENT_FAILED',
    ];

    it('opens the plan or AI Store for roles that can view billing', () => {
      for (const role of ADMINS) {
        for (const type of SUBSCRIPTION) {
          expect(activityTarget(type, {}, role)).toEqual({ href: '/billing', label: 'View plan' });
        }
        for (const type of AI_GRANT) {
          expect(activityTarget(type, {}, role)).toEqual({
            href: '/ai-store',
            label: 'View AI Store',
          });
        }
      }
    });

    it('has no target for roles that cannot view billing', () => {
      for (const role of NON_ADMINS) {
        for (const type of [...SUBSCRIPTION, ...AI_GRANT]) {
          expect(activityTarget(type, {}, role)).toBeNull();
        }
      }
    });

    it('has no target for the admin-only "ask your primary admin" copies', () => {
      for (const role of ALL_ROLES) {
        expect(activityTarget('SUBSCRIPTION_GRACE_PERIOD_ADMIN', {}, role)).toBeNull();
        expect(activityTarget('AI_GRANT_GRACE_PERIOD_ADMIN', {}, role)).toBeNull();
      }
    });
  });

  it('has no target for informational or unknown types', () => {
    for (const type of [
      'ESTATE_DEACTIVATED',
      'ESTATE_DEACTIVATION_SCHEDULED',
      'ESTATE_REACTIVATED',
      'ACCOUNT_DEACTIVATED',
      'ACCOUNT_DEACTIVATION_SCHEDULED',
      'ROLE_PROMOTED',
      'ROLE_DEMOTED',
      'WELCOME',
      'EMAIL_VERIFICATION',
      'FORGOT_PASSWORD',
      'HOUSEHOLD_NEEDS_HEAD',
      'SOMETHING_NEW',
      '',
    ]) {
      for (const role of ALL_ROLES) {
        expect(activityTarget(type, { id: ID }, role)).toBeNull();
      }
    }
    expect(activityTarget(undefined, null, 'admin')).toBeNull();
    expect(activityTarget(null, null, 'admin')).toBeNull();
  });
});
