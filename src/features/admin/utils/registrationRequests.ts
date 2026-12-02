import type { RegistrationRequest } from '@/src/features/admin/types/registrationRequest';

const ROLE_LABEL: Record<RegistrationRequest['role'], string> = {
  resident: 'Resident',
  security: 'Security Personnel',
};

const titleCase = (value: string) =>
  value
    .trim()
    .split(/\s+/)
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ');

/** What a request card shows: who, what they asked to be, and how to reach them. */
export function describeRegistrationRequest(request: RegistrationRequest) {
  return {
    name: titleCase(`${request.first_name} ${request.last_name}`),
    roleLabel: ROLE_LABEL[request.role] ?? titleCase(request.role),
    contact: [request.email, request.phone_number].filter(Boolean).join('  •  '),
    address: request.home_address,
  };
}
