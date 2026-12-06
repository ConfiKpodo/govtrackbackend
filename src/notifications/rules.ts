import type { RecordChanged } from '../common/events/record-changed.js';

export interface Rule {
  title: string;
  // The user named in this column of the record
  to?: string;
  // Or everyone holding this permission who can reach the project
  permission?: string;
  when?: (event: RecordChanged) => boolean;
}

const submitted = (title: string, permission: string): Rule => ({
  title,
  permission,
});

const decided = (title: string, to: string): Rule => ({ title, to });

const awaitingApproval = submitted(
  'Expenditure awaiting approval',
  'expenditures.approve',
);

// Keyed by "entity.ACTION", as recorded in the audit log
export const RULES: Record<string, Rule> = {
  'project_assignments.ASSIGN': {
    title: 'You were assigned to a project',
    to: 'user_id',
  },

  'inspections.SUBMIT': submitted(
    'Inspection awaiting review',
    'inspections.review',
  ),
  'inspections.VERIFY': decided('Inspection verified', 'inspector_id'),
  'inspections.REJECT': decided('Inspection rejected', 'inspector_id'),
  'inspections.REQUEST_FOLLOW_UP': decided(
    'Inspection needs follow-up',
    'inspector_id',
  ),

  'milestone_updates.SUBMIT': submitted(
    'Milestone update awaiting verification',
    'milestone_updates.verify',
  ),
  'milestone_updates.VERIFY': decided(
    'Milestone update verified',
    'submitted_by',
  ),
  'milestone_updates.REJECT': decided(
    'Milestone update rejected',
    'submitted_by',
  ),

  'progress_reports.SUBMIT': submitted(
    'Progress report awaiting review',
    'progress_reports.review',
  ),
  'progress_reports.APPROVE': decided(
    'Progress report approved',
    'submitted_by',
  ),
  'progress_reports.REJECT': decided(
    'Progress report rejected',
    'submitted_by',
  ),
  'progress_reports.REQUEST_REVISION': decided(
    'Progress report needs revision',
    'submitted_by',
  ),

  'expenditures.RECORD': {
    ...awaitingApproval,
    when: ({ record }) => record.payment_status === 'PENDING_APPROVAL',
  },
  'expenditures.SUBMIT': awaitingApproval,
  'expenditures.APPROVE': decided('Expenditure approved', 'recorded_by'),
  'expenditures.REJECT': decided('Expenditure rejected', 'recorded_by'),
  'expenditures.PAY': decided('Expenditure paid', 'recorded_by'),

  'publications.SUBMIT': submitted(
    'Publication awaiting review',
    'publications.review',
  ),
  'publications.APPROVE': decided('Publication approved', 'submitted_by'),
  'publications.REJECT': decided('Publication rejected', 'submitted_by'),
  'publications.REQUEST_REVISION': decided(
    'Publication needs revision',
    'submitted_by',
  ),

  'project_issues.REPORT': submitted(
    'New project issue',
    'project_issues.manage',
  ),
  'project_issues.UPDATE': {
    title: 'An issue was assigned to you',
    to: 'assigned_to',
    when: ({ record, before }) => record.assigned_to !== before?.assigned_to,
  },
  'project_issues.RESOLVE': decided('Issue resolved', 'reported_by'),
  'project_issues.CLOSE': decided('Issue closed', 'resolved_by'),
  'project_issues.REOPEN': decided('Issue reopened', 'assigned_to'),

  'citizen_feedback.SUBMIT': submitted(
    'New citizen feedback',
    'citizen_feedback.moderate',
  ),
};
