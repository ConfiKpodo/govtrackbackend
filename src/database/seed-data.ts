const crud = (resource: string) =>
  ['read', 'create', 'update', 'delete'].map(
    (action) => `${resource}.${action}`,
  );

// Every permission required by a controller (checked in seed-data.spec.ts)
export const PERMISSIONS: string[] = [
  ...crud('users'),
  'users.read_roles',
  'users.assign_roles',
  'users.remove_roles',
  ...crud('roles'),
  'roles.read_permissions',
  'roles.assign_permissions',
  'roles.remove_permissions',
  ...crud('permissions'),
  'permissions.read_roles',
  ...crud('ministries'),
  ...crud('agencies'),
  ...crud('regions'),
  ...crud('districts'),
  ...crud('contractors'),
  ...crud('funding_sources'),
  'projects.read',
  'projects.create',
  'projects.update',
  // Decide which projects a user can reach (see ProjectAccessService)
  'projects.access_all',
  'projects.access_ministry',
  'project_assignments.read',
  'project_assignments.create',
  'project_assignments.delete',
  'contracts.read',
  'contracts.create',
  'contracts.update',
  'audit_logs.read',
];

// Ghana's 16 regions with their ISO 3166-2:GH codes (without the GH- prefix)
export const REGIONS = [
  { name: 'Ahafo', code: 'AF' },
  { name: 'Ashanti', code: 'AH' },
  { name: 'Bono', code: 'BO' },
  { name: 'Bono East', code: 'BE' },
  { name: 'Central', code: 'CP' },
  { name: 'Eastern', code: 'EP' },
  { name: 'Greater Accra', code: 'AA' },
  { name: 'North East', code: 'NE' },
  { name: 'Northern', code: 'NP' },
  { name: 'Oti', code: 'OT' },
  { name: 'Savannah', code: 'SV' },
  { name: 'Upper East', code: 'UE' },
  { name: 'Upper West', code: 'UW' },
  { name: 'Volta', code: 'TV' },
  { name: 'Western', code: 'WP' },
  { name: 'Western North', code: 'WN' },
];
