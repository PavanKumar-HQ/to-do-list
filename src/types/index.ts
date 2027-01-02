// Strict types for Personal Life OS (Local-first, offline-first)

export type EntityType = 
  | 'inbox'
  | 'task' 
  | 'reminder' 
  | 'note' 
  | 'idea' 
  | 'dont_forget' 
  | 'person' 
  | 'followup' 
  | 'event' 
  | 'list' 
  | 'goal' 
  | 'routine' 
  | 'journal' 
  | 'expense' 
  | 'income' 
  | 'budget' 
  | 'credit_card' 
  | 'recurring_expense' 
  | 'savings_goal' 
  | 'attachment' 
  | 'voice_note'
  | 'relationship'
  | 'commitment'
  | 'decision'
  | 'open_loop'
  | 'dependency'
  | 'future_message'
  | 'review_session'
  | 'life_context'
  | 'canvas'
  | 'warranty'
  | 'family_member'
  | 'care_reminder'
  | 'document'
  | 'invite'
  | 'project'
  | 'milestone'
  | 'saved_view'
  | 'time_log'
  | 'memory';

export type Priority = 'low' | 'medium' | 'high';
export type ConsequenceLevel = 'none' | 'minor' | 'important' | 'significant' | 'critical';
export type TaskStatus = 'inbox' | 'todo' | 'in_progress' | 'waiting' | 'blocked' | 'completed' | 'cancelled' | 'archived';
export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

// Provenance Metadata: Answers "Where did this come from, why, and what caused it?"
export interface ProvenanceMetadata {
  source: 'manual' | 'inbox' | 'conversion' | 'recurrence' | 'backup_restore' | 'quick_capture';
  sourceEntityId?: string;
  sourceEntityType?: EntityType;
  createdVia?: string; // e.g. "Quick Add", "Natural Parser", "Note Conversion"
}

export interface InboxItem {
  id: string;
  rawText: string;
  notes?: string;
  tags: string[];
  isProcessed: boolean;
  processedToType?: EntityType;
  processedToId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface RelationshipItem {
  id: string;
  sourceId: string;
  sourceType: EntityType;
  targetId: string;
  targetType: EntityType;
  relationshipLabel?: string;
  createdAt: string;
}

export interface CommitmentItem {
  id: string;
  who: string; // Contact name or "Self"
  personId?: string;
  what: string; // Commitment / promise description
  promisedDate: string; // YYYY-MM-DD
  context?: string; // Why it was made / background
  status: 'pending' | 'fulfilled' | 'broken' | 'rescheduled';
  provenance?: ProvenanceMetadata;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface DecisionItem {
  id: string;
  title: string;
  reason: string; // The "Why" behind the decision
  alternativesConsidered: string[];
  decisionDate: string; // YYYY-MM-DD
  reviewDate?: string; // YYYY-MM-DD (e.g. 6 months later)
  status: 'active' | 'reviewed' | 'superseded' | 'abandoned';
  linkedEntityIds?: string[];
  provenance?: ProvenanceMetadata;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type OpenLoopType = 'waiting_on' | 'promised' | 'stale' | 'overdue' | 'financial' | 'someday' | 'unresolved_thought';

export interface OpenLoopItem {
  id: string;
  title: string;
  loopType: OpenLoopType;
  sourceEntityId?: string;
  sourceEntityType?: EntityType;
  waitingOnPersonId?: string;
  waitingOnPersonName?: string;
  consequence?: ConsequenceLevel;
  nextAction?: string;
  notes?: string;
  status: 'open' | 'closed' | 'snoozed';
  snoozedUntil?: string;
  provenance?: ProvenanceMetadata;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  deletedAt?: string;
}

export interface DependencyItem {
  id: string;
  blockerType: EntityType;
  blockerId: string;
  blockedType: EntityType;
  blockedId: string;
  reason?: string;
  createdAt: string;
}

export interface FutureMessageItem {
  id: string;
  title: string;
  message: string;
  openDate: string; // YYYY-MM-DD (Message to Future Self)
  isOpened: boolean;
  openedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface ReviewSessionItem {
  id: string;
  reviewType: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'clean_life';
  completedAt: string;
  loopsClosedCount: number;
  commitmentsReviewedCount: number;
  tasksCleanedCount: number;
  notesArchivedCount: number;
  nextPriorities?: string[];
  notes?: string;
}

export interface LifeContextItem {
  id: string;
  name: string; // e.g. "Work", "Brandex", "Personal Health", "Finance"
  description?: string;
  color?: string;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  why?: string; // "Why does this exist?" context
  consequence?: ConsequenceLevel; // Real-world consequence if missed
  status: TaskStatus;
  priority: Priority;
  category?: string;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  reminderAt?: string; // ISO string
  recurrence: RecurrenceType;
  subtasks: Subtask[];
  tags: string[];
  linkedPersonId?: string;
  linkedEventId?: string;
  linkedNoteId?: string;
  goalId?: string;
  projectId?: string;
  milestoneId?: string;
  parentTaskId?: string;
  startDate?: string; // YYYY-MM-DD
  scheduledDate?: string; // YYYY-MM-DD
  estimatedMinutes?: number;
  actualMinutes?: number;
  sortOrder?: number;
  snoozedUntil?: string;
  attachmentIds?: string[];
  isPinned?: boolean;
  isMinimumDay?: boolean; // Highlighted for Minimum Day focus
  timeBlock?: 'morning' | 'afternoon' | 'evening'; // Daily Planner time blocks
  priorityCode?: 'P1' | 'P2' | 'P3'; // P1 (Critical), P2 (High), P3 (Normal)
  postponeCount?: number; // Times this task was postponed
  lastPostponedAt?: string;
  lastActivityAt?: string;
  blockedByTaskIds?: string[]; // Dependencies
  waitingOnPersonId?: string;
  waitingOnSince?: string;
  nextAction?: string;
  provenance?: ProvenanceMetadata;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  deletedAt?: string; // If in trash
}

export interface AttentionItem {
  id: string;
  type: 'overdue' | 'waiting' | 'commitment' | 'stale' | 'financial' | 'resurface' | 'postponed' | 'decision_review';
  title: string;
  reason: string;
  severity: 'critical' | 'high' | 'medium' | 'info';
  consequence?: ConsequenceLevel;
  entityType?: EntityType;
  entityId?: string;
  date?: string;
  actionLabel?: string;
  suggestedActions: Array<'complete' | 'snooze' | 'reschedule' | 'archive' | 'make_smaller' | 'open_context' | 'dismiss'>;
}

export interface LifeLoadAssessment {
  level: 'light' | 'moderate' | 'heavy' | 'overloaded';
  score: number;
  summary: string;
  breakdown: {
    overdueCount: number;
    todayCount: number;
    waitingCount: number;
    staleCount: number;
    upcomingPaymentMinor: number;
    criticalCount: number;
    openLoopCount: number;
  };
}

export type ReminderStatus = 'active' | 'snoozed' | 'dismissed' | 'completed';

export interface ReminderItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  recurrence: RecurrenceType;
  snoozedUntil?: string; // ISO string
  status: ReminderStatus;
  notificationState?: 'scheduled' | 'cancelled' | 'delivered';
  linkedType?: EntityType;
  linkedId?: string;
  snoozeCount?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}


export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  why?: string; // Reason or context for creating this note
  resurfaceDate?: string; // Temporal note resurface trigger (YYYY-MM-DD)
  category?: string;
  tags: string[];
  isPinned: boolean;
  checklistItems: ChecklistItem[];
  attachmentIds: string[];
  voiceNoteIds: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  deletedAt?: string;
}

export interface IdeaItem {
  id: string;
  title: string;
  description: string;
  category?: string;
  tags: string[];
  isPinned: boolean;
  status: 'active' | 'converted' | 'archived';
  convertedToType?: EntityType;
  convertedToId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface DontForgetItem {
  id: string;
  text: string;
  triggerDate?: string; // YYYY-MM-DD
  priority: Priority;
  isPinned: boolean;
  isDismissed: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface PersonItem {
  id: string;
  name: string;
  relationship?: string;
  notes?: string;
  phone?: string;
  email?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type FollowupStatus = 'waiting' | 'followup' | 'resolved';

export interface FollowupItem {
  id: string;
  personId: string;
  personName: string;
  subject: string;
  description?: string;
  dueDate?: string; // YYYY-MM-DD
  reminderAt?: string;
  status: FollowupStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface EventReminderSchedule {
  oneDayBefore: boolean;
  recurringHours?: number; // e.g. 2 for every 2 hours until event/dismissed
  customTime?: string;
  enabled: boolean;
  lastNotifiedAt?: string;
  isDismissed?: boolean;
}

export interface EventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  location?: string;
  notes?: string;
  personId?: string;
  category?: 'meeting' | 'personal' | 'deadline' | 'travel' | 'health' | 'work' | string;
  color?: string; // e.g. #3b82f6, #10b981, #f59e0b, #8b5cf6, #f43f5e
  reminderAt?: string;
  reminderSchedule?: EventReminderSchedule;
  recurrence: RecurrenceType;
  preparationTaskIds?: string[]; // Tasks to do before you go
  followupNotes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface CustomListItem {
  id: string;
  title: string;
  category?: string;
  isPinned: boolean;
  items: {
    id: string;
    text: string;
    completed: boolean;
    order: number;
  }[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Milestone {
  id: string;
  title: string;
  target: number;
  completed: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  description?: string;
  why?: string; // "Why does this exist?" purpose
  nextAction?: string; // Single clear next step
  lastActivityAt?: string; // Tracks staleness
  targetAmount: number;
  currentAmount: number;
  unit: string; // e.g. "₹", "%", "pages", "hours"
  deadline?: string;
  status: 'not_started' | 'active' | 'completed' | 'archived';
  milestones: Milestone[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface RoutineStep {
  id: string;
  title: string;
  completed: boolean;
}

export interface RoutineItem {
  id: string;
  title: string;
  frequency: 'morning' | 'evening' | 'daily' | 'weekly' | 'monthly';
  steps: RoutineStep[];
  lastCompletedDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD (canonical identifier)
  title?: string;
  content: string;
  mood?: 'great' | 'good' | 'neutral' | 'tough' | 'exhausted';
  tags: string[];
  attachmentIds: string[];
  voiceNoteIds: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type PaymentMethod = 'upi' | 'cash' | 'card' | 'bank' | 'other';

export interface ExpenseItem {
  id: string;
  amountMinor: number; // Integer minor units (e.g. 45050 paise for ₹450.50)
  currency: string; // e.g. "INR", "USD"
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  category: string;
  paymentMethod: PaymentMethod;
  isBusiness: boolean;
  notes?: string;
  why?: string; // Purpose / reason for the spend
  linkedPersonId?: string; // Connect money to people
  receiptAttachmentId?: string;
  recurringExpenseId?: string;
  goalId?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface IncomeItem {
  id: string;
  amountMinor: number; // Minor units
  currency: string;
  source: string;
  date: string; // YYYY-MM-DD
  category: string;
  isRecurring: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface BudgetItem {
  id: string;
  month: string; // YYYY-MM
  category: string; // "Overall" or specific category
  budgetAmountMinor: number; // Minor units
  createdAt: string;
  updatedAt: string;
}

export interface CreditCardItem {
  id: string;
  cardName: string;
  creditLimitMinor: number;
  currentBalanceMinor: number;
  billingDay: number; // 1-31
  paymentDueDay: number; // 1-31
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface RecurringExpenseItem {
  id: string;
  title: string;
  amountMinor: number;
  category: string;
  paymentMethod: PaymentMethod;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  nextDueDate: string; // YYYY-MM-DD
  reminderAt?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface SavingsGoalItem {
  id: string;
  title: string;
  targetAmountMinor: number;
  currentAmountMinor: number;
  deadline?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string; // Stored securely locally in IndexedDB
  createdAt: string;
  deletedAt?: string;
}

export interface VoiceNoteItem {
  id: string;
  title: string;
  durationSeconds: number;
  audioBase64: string;
  linkedType?: EntityType;
  linkedId?: string;
  createdAt: string;
  deletedAt?: string;
}

export interface TemplateItem {
  id: string;
  type: 'task_list' | 'travel' | 'routine' | 'followup';
  title: string;
  description: string;
  payloadJson: string;
  createdAt: string;
}

export interface AppSettings {
  id: string; // 'current_settings'
  currencySymbol: string; // e.g. "₹", "$", "€", "£"
  currencyCode: string; // "INR", "USD", etc.
  weekStartsMonday: boolean;
  defaultScreen: 'home' | 'inbox' | 'tasks' | 'calendar' | 'more';
  quietHoursEnabled: boolean;
  quietHoursStart: string; // "22:00"
  quietHoursEnd: string; // "07:00"
  budgetWarningThreshold: number; // 50, 75, 90, 100%
  backupReminderDays: number; // 1, 3, 7, 0 (manual)
  lastBackupDate?: string;
  changesSinceBackup: number;
  theme: 'light' | 'dark';
  accentColor?: AccentColor;
  density?: 'comfortable' | 'compact';
  reducedMotion?: boolean;
  sidebarCollapsed?: boolean;
  recentScreens?: string[];
  pinnedScreens?: string[];
  isOnboarded?: boolean;
  momentumEnabled?: boolean;
  displayName?: string;
  displayNameUpdatedAt?: string;
  avatarId?: string;
  reminderTone?: string;
}

export type AccentColor =
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'violet'
  | 'green'
  | 'teal'
  | 'orange'
  | 'red'
  | 'rose'
  | 'slate';

export interface AuditHistoryEntry {
  id: string;
  action: 'create' | 'update' | 'complete' | 'delete' | 'restore' | 'archive';
  entityType: EntityType;
  entityId: string;
  summary: string;
  timestamp: string;
}

// Canvas Module Types (Section 17-23)
export interface CanvasObject {
  id: string;
  type: 'stroke' | 'text' | 'shape' | 'arrow' | 'line' | 'image';
  x: number;
  y: number;
  width?: number;
  height?: number;
  points?: { x: number; y: number }[];
  color: string;
  strokeWidth: number;
  fill?: string;
  text?: string;
  fontSize?: number;
  shapeType?: 'rectangle' | 'circle';
  imageDataUrl?: string;
  createdAt: string;
}

export interface CanvasItem {
  id: string;
  name: string;
  thumbnail?: string;
  background?: string;
  objects: CanvasObject[];
  relatedEntities?: { entityType: EntityType; entityId: string }[];
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Warranty Module Types (Section 24-26)
export interface WarrantyItem {
  id: string;
  itemName: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  purchaseDate: string; // YYYY-MM-DD
  purchasePriceMinor?: number; // integer minor units
  currency?: string;
  seller?: string;
  warrantyProvider?: string;
  warrantyStart: string; // YYYY-MM-DD
  warrantyEnd: string; // YYYY-MM-DD
  receiptAttachmentId?: string;
  documentIds?: string[];
  notes?: string;
  relatedExpenseId?: string;
  reminderDaysBefore?: number; // e.g. 30, 14, 7
  status: 'active' | 'expiring_soon' | 'expired' | 'archived';
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Family Care Module Types (Section 27-30)
export interface FamilyImportantDate {
  id: string;
  label: string; // e.g. "Birthday", "Anniversary"
  date: string; // YYYY-MM-DD
}

export interface FamilyMemberItem {
  id: string;
  name: string;
  relationship: string; // e.g. "Mother", "Father", "Spouse", "Child", "Sibling", "Grandparent"
  phone?: string;
  email?: string;
  importantDates: FamilyImportantDate[];
  notes?: string;
  documentIds?: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type CareReminderType =
  | 'appointment'
  | 'medication'
  | 'document_expiry'
  | 'check_in'
  | 'call'
  | 'collect_report'
  | 'renew'
  | 'buy_item'
  | 'other';

export interface CareReminderItem {
  id: string;
  familyMemberId: string;
  familyMemberName: string;
  title: string;
  reminderType: CareReminderType;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  notes?: string;
  status: 'active' | 'completed' | 'snoozed';
  snoozedUntil?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Document Management (Section 31)
export type DocumentCategory =
  | 'id'
  | 'govt_id'
  | 'certificate'
  | 'warranty'
  | 'receipt'
  | 'medical'
  | 'insurance'
  | 'agreement'
  | 'other';

export interface DocumentItem {
  id: string;
  title: string;
  category: DocumentCategory;
  documentNumber?: string; // Government ID / passport / license number
  holderName?: string;     // Name printed on document
  expiryDate?: string;     // Expiry date (YYYY-MM-DD)
  issueDate?: string;      // Issue date (YYYY-MM-DD)
  relatedEntityType: EntityType;
  relatedEntityId: string;
  attachmentId?: string;
  fileData?: string; // base64 data url for preview/download
  fileName: string;
  fileSize: number;
  mimeType: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Invite System (Section 32-35)
export interface InviteItem {
  id: string;
  token: string;
  durationLabel: '24 hours' | '7 days' | '30 days';
  expiresAt: string; // ISO string
  createdAt: string;
  attributionCount: number;
}

// Full portable versioned backup package definition (.plife) - Section 24
export interface BackupPayload {
  format?: string; // 'personal-life-os-backup'
  backupVersion?: number; // 1
  schemaVersion: number;
  appVersion: string;
  appName: string;
  exportDate: string;
  timezone?: string;
  currency?: string;
  devicePlatform: string;
  recordCount: number;
  integrity?: {
    checksum: string;
    algorithm: string;
  };
  isEncrypted?: boolean;
  saltHex?: string;
  ivHex?: string;
  encryptedBlobBase64?: string;
  tables: {
    inbox: InboxItem[];
    tasks: TaskItem[];
    reminders: ReminderItem[];
    notes: NoteItem[];
    ideas: IdeaItem[];
    dontForget: DontForgetItem[];
    people: PersonItem[];
    followups: FollowupItem[];
    events: EventItem[];
    lists: CustomListItem[];
    goals: GoalItem[];
    routines: RoutineItem[];
    journalEntries: JournalEntry[];
    expenses: ExpenseItem[];
    income: IncomeItem[];
    budgets: BudgetItem[];
    creditCards: CreditCardItem[];
    recurringExpenses: RecurringExpenseItem[];
    savingsGoals: SavingsGoalItem[];
    attachments: AttachmentItem[];
    voiceNotes: VoiceNoteItem[];
    relationships: RelationshipItem[];
    commitments?: CommitmentItem[];
    decisions?: DecisionItem[];
    openLoops?: OpenLoopItem[];
    dependencies?: DependencyItem[];
    futureMessages?: FutureMessageItem[];
    reviewSessions?: ReviewSessionItem[];
    lifeContexts?: LifeContextItem[];
    canvases?: CanvasItem[];
    warranties?: WarrantyItem[];
    familyMembers?: FamilyMemberItem[];
    careReminders?: CareReminderItem[];
    documents?: DocumentItem[];
    invites?: InviteItem[];
    vaultResources?: VaultResourceItem[];
    meetingNotes?: MeetingNoteItem[];
    conversationLogs?: ConversationLogItem[];
    habits?: HabitItem[];
    studySubjects?: StudySubjectItem[];
    projects?: ProjectItem[];
    savedViews?: SavedViewItem[];
    timeLogs?: TimeLogItem[];
    memories?: MemoryItem[];
    memoryVersions?: MemoryVersionItem[];
    settings?: AppSettings;
    auditHistory?: AuditHistoryEntry[];
  };
}

export interface BackupPreviewSummary {
  isValid: boolean;
  errorMessage?: string;
  schemaVersion: number;
  exportDate: string;
  totalRecords: number;
  isEncrypted?: boolean;
  counts: {
    inbox: number;
    tasks: number;
    reminders: number;
    notes: number;
    ideas: number;
    dontForget: number;
    people: number;
    followups: number;
    events: number;
    lists: number;
    goals: number;
    routines: number;
    journalEntries: number;
    expenses: number;
    income: number;
    budgets: number;
    creditCards: number;
    recurringExpenses: number;
    savingsGoals: number;
    attachments: number;
    voiceNotes: number;
    relationships: number;
    commitments?: number;
    decisions?: number;
    openLoops?: number;
    dependencies?: number;
    futureMessages?: number;
    reviewSessions?: number;
    lifeContexts?: number;
    canvases?: number;
    warranties?: number;
    familyMembers?: number;
    careReminders?: number;
    documents?: number;
    invites?: number;
    vaultResources?: number;
    meetingNotes?: number;
    conversationLogs?: number;
    habits?: number;
    studySubjects?: number;
    projects?: number;
    savedViews?: number;
    timeLogs?: number;
    memories?: number;
    memoryVersions?: number;
  };
}

// "Where Did I Put That?" — Personal Belongings & Resource Vault (Physical items & digital resources)
export type VaultCategory =
  | 'keys_essentials'  // Keys, Car Key, Bike Key, Wallets, IDs, Access Cards
  | 'gadgets_buds'     // Earbuds / AirPods, Chargers, Cables, Devices
  | 'personal_items'   // Glasses, Watch, Medicine, Passport, Important Belongings
  | 'tools_home'       // Tools, Hardware, Spare Keys, Storage Boxes, Luggage
  | 'website_tech'     // Websites, Repos, Portals, Online Tools
  | 'credential_hint'  // Username & login hints (no passwords)
  | 'general'          // General everyday items
  | 'website'
  | 'github_repo'
  | 'document'
  | 'tool';

export interface VaultResourceItem {
  id: string;
  title: string;
  category: VaultCategory;
  url?: string;
  locationHint?: string; // Where is it kept? (e.g., "Folder in Google Drive / Brandex Docs")
  usernameHint?: string; // e.g. "pavankumar@gmail.com" or "GitHub SSO" (NO PASSWORDS)
  notes?: string;
  tags: string[];
  isPinned?: boolean;
  lastAccessedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Meeting / Conversation Memory & Gemini AI Meeting Notes
export interface MeetingPromiseItem {
  id: string;
  what: string;
  who: 'me' | 'them';
  completed: boolean;
  convertedToTaskId?: string;
}

export interface MeetingNoteItem {
  id: string;
  title: string;
  personId?: string;
  personName?: string;
  meetingDate: string; // YYYY-MM-DD
  durationMinutes?: number;
  rawTranscript: string;
  englishTranscript: string;
  detectedLanguage?: string;
  summary: string;
  keyTakeaways: string[];
  promisesMade: MeetingPromiseItem[];
  decisions: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface ConversationLogItem {
  id: string;
  personId: string;
  date: string; // YYYY-MM-DD
  topic: string;
  notes: string;
  promises?: string;
  nextFollowupDate?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Habit Tracker (Streak-based Tracker)
export type HabitCategory = 'health' | 'fitness' | 'learning' | 'mind' | 'routine' | 'career';

export interface HabitItem {
  id: string;
  name: string;
  category: HabitCategory;
  color?: string;
  streak: number; // Current active streak count
  bestStreak: number; // Longest streak achieved
  completedDates: string[]; // ['YYYY-MM-DD']
  targetDaysPerWeek: number; // e.g. 7 for everyday, 5 for weekdays
  reminderTime?: string; // HH:mm
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// Study Planner (Subjects -> Chapters -> Deadlines -> Progress)
export interface StudyChapter {
  id: string;
  title: string;
  completed: boolean;
  deadline?: string; // YYYY-MM-DD
  notes?: string;
  completedAt?: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description?: string;
  objective?: string;
  status: 'active' | 'on_hold' | 'completed' | 'archived';
  color?: string;
  goalId?: string;
  nextAction?: string;
  nextReviewDate?: string;
  targetDate?: string;
  tags: string[];
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  deletedAt?: string;
}

export type TaskViewMode = 'board' | 'list' | 'table' | 'timeline';

export interface SavedViewItem {
  id: string;
  name: string;
  scope: 'tasks' | 'projects';
  viewMode: TaskViewMode;
  filterStatus?: string;
  filterPriority?: string;
  filterProjectId?: string;
  groupBy?: 'status' | 'priority' | 'project';
  sortBy?: 'sortOrder' | 'dueDate' | 'priority' | 'updatedAt';
  showCompleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TimeLogItem {
  id: string;
  taskId: string;
  projectId?: string;
  startedAt: string;
  endedAt?: string;
  durationMinutes: number;
  notes?: string;
  createdAt: string;
}

export type MemoryCategory =
  | 'core'
  | 'episodic'
  | 'semantic'
  | 'project'
  | 'procedural'
  | 'intent'
  | 'relationship'
  | 'source'
  | 'reflective';

export type MemoryRetentionState =
  | 'ordinary'
  | 'pinned'
  | 'locked'
  | 'superseded'
  | 'archived'
  | 'deleted';

export type MemoryEpistemicStatus =
  | 'fact'
  | 'opinion'
  | 'hypothesis'
  | 'proposed_decision'
  | 'confirmed_decision';

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  retentionState: MemoryRetentionState;
  epistemicStatus?: MemoryEpistemicStatus;
  privacyLevel?: 'private' | 'shared' | 'sensitive';
  confidence?: number; // 0..1
  sourceUrl?: string;
  sourceAuthor?: string;
  sourceLabel?: string;
  projectId?: string;
  tags: string[];
  wikiLinks: string[]; // extracted [[Title]] links
  supersededById?: string;
  supersedesId?: string;
  lastReviewedAt?: string;
  provenance?: ProvenanceMetadata;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  deletedAt?: string;
}

export interface MemoryVersionItem {
  id: string;
  memoryId: string;
  versionNumber: number;
  title: string;
  content: string;
  category: MemoryCategory;
  changeReason?: string;
  createdAt: string;
}

export interface StudySubjectItem {
  id: string;
  title: string;
  category?: string; // e.g. "Tech", "Math", "Exam Prep", "Languages"
  color?: string;
  deadline?: string; // Target completion date
  chapters: StudyChapter[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
