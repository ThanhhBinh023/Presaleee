import { dbPool } from './infrastructure/database/connection.js';
import { PostgresKnowledgeRepository } from './infrastructure/database/repositories/PostgresKnowledgeRepository.js';
import { PostgresProposalRepository } from './infrastructure/database/repositories/PostgresProposalRepository.js';
import { PostgresMeetingRepository } from './infrastructure/database/repositories/PostgresMeetingRepository.js';

import { GeminiEmbeddingGateway } from './infrastructure/ai/GeminiEmbeddingGateway.js';
import { FastAPILMGateway } from './infrastructure/ai/FastAPILMGateway.js';
import { ExcelProposalExporterService } from './infrastructure/services/ExcelProposalExporterService.js';
import { PdfProposalExporterService } from './infrastructure/services/PdfProposalExporterService.js';

import { SearchHybridRAGUseCase } from './application/use-cases/SearchHybridRAGUseCase.js';
import { IngestDocumentUseCase } from './application/use-cases/IngestDocumentUseCase.js';
import { GenerateProposalUseCase } from './application/use-cases/GenerateProposalUseCase.js';

import { CreateProposalUseCase } from './application/use-cases/CreateProposalUseCase.js';
import { GetProposalByIdUseCase } from './application/use-cases/GetProposalByIdUseCase.js';
import { ListProposalsUseCase } from './application/use-cases/ListProposalsUseCase.js';
import { UpdateProposalUseCase } from './application/use-cases/UpdateProposalUseCase.js';
import { UpdateProposalSheetUseCase } from './application/use-cases/UpdateProposalSheetUseCase.js';
import { DeleteProposalUseCase } from './application/use-cases/DeleteProposalUseCase.js';
import { ExportProposalToExcelUseCase } from './application/use-cases/ExportProposalToExcelUseCase.js';
import { CreateProposalFromLeadUseCase } from './application/use-cases/CreateProposalFromLeadUseCase.js';
import { GenerateProposalSheetsUseCase } from './application/use-cases/GenerateProposalSheetsUseCase.js';
import { ExportProposalToPdfUseCase } from './application/use-cases/ExportProposalToPdfUseCase.js';
import { GenerateProposalFromLeadUseCase } from './application/use-cases/GenerateProposalFromLeadUseCase.js';
import { GenerateUIDesignBriefUseCase } from './application/use-cases/GenerateUIDesignBriefUseCase.js';

import { RAGController } from './presentation/controllers/RAGController.js';
import { ProposalController } from './presentation/controllers/ProposalController.js';
import { LeadIntakeController } from './presentation/controllers/LeadIntakeController.js';
import { AnalyzeLeadIntakeUseCase } from './application/use-cases/AnalyzeLeadIntakeUseCase.js';
import { PostgresAuthRepository } from './infrastructure/database/repositories/PostgresAuthRepository.js';
import { AuthController } from './presentation/controllers/AuthController.js';
import {
  LoginUseCase,
  RefreshSessionUseCase,
  LogoutUseCase,
  GetCurrentUserUseCase,
  ForgotPasswordUseCase,
  ResetPasswordUseCase,
  GoogleOAuthLoginUseCase
} from './application/use-cases/AuthUseCases.js';
import { GoogleOAuthService } from './application/services/GoogleOAuthService.js';
import { PostgresLeadRepository } from './infrastructure/database/repositories/PostgresLeadRepository.js';
import {
  CreateLeadUseCase,
  ListLeadsUseCase,
  GetLeadUseCase,
  UpdateLeadUseCase,
  UpdateLeadStatusUseCase,
  DeleteLeadUseCase,
  QualifyLeadUseCase,
  SaveQualificationUseCase,
  GetLatestQualificationUseCase
} from './application/use-cases/LeadUseCases.js';
import { PostgresDashboardRepository } from './infrastructure/database/repositories/PostgresDashboardRepository.js';
import { GetDashboardAdminAnalyticsUseCase, GetDashboardOverviewUseCase, ListDashboardActivityUseCase, ListDashboardLeadsUseCase } from './application/use-cases/DashboardUseCases.js';
import { DashboardController } from './presentation/controllers/DashboardController.js';
import { KnowledgeController } from './presentation/controllers/KnowledgeController.js';
import { ListKnowledgeDocumentsUseCase, GetKnowledgeDocumentUseCase, DeleteKnowledgeDocumentUseCase } from './application/use-cases/KnowledgeVaultUseCases.js';
import { AskKnowledgeUseCase } from './application/use-cases/AskKnowledgeUseCase.js';
import { MeetingController } from './presentation/controllers/MeetingController.js';
import {
  AnalyzeMeetingUseCase, CreateMeetingUseCase, GetMeetingUseCase,
  ListLeadMeetingsUseCase, SaveMeetingTranscriptUseCase, UpdateMeetingStatusUseCase
} from './application/use-cases/MeetingUseCases.js';
import { SubmitProposalForReviewUseCase } from './application/use-cases/SubmitProposalForReviewUseCase.js';
import { PostgresPortalRepository } from './infrastructure/database/repositories/PostgresPortalRepository.js';
import { PortalController } from './presentation/controllers/PortalController.js';
import {
  AskPortalProposalUseCase, CreatePortalCommentUseCase, CreatePortalSessionUseCase,
  CreatePortalMaterialUseCase, DeletePortalMaterialUseCase,
  ExportPortalProposalPdfUseCase, GetPortalProposalUseCase, ListPortalCommentsUseCase,
  ListPortalMaterialsUseCase, RevokePortalSessionUseCase,
  ListProposalPortalSessionsUseCase, ListProposalPortalMaterialsUseCase,
  ListStaffPortalCommentsUseCase
} from './application/use-cases/PortalUseCases.js';
import { PostgresClientRepository } from './infrastructure/database/repositories/PostgresClientRepository.js';
import { PostgresRateCardRepository } from './infrastructure/database/repositories/PostgresRateCardRepository.js';
import { PostgresUserRepository } from './infrastructure/database/repositories/PostgresUserRepository.js';
import { PostgresAuditRepository } from './infrastructure/database/repositories/PostgresAuditRepository.js';
import { ReferenceValidator } from './application/services/ReferenceValidator.js';
import {
  CreateClientUseCase, DeleteClientUseCase, GetClientUseCase,
  ListClientsUseCase, ListClientLeadsUseCase, UpdateClientContactUseCase, UpdateClientUseCase
} from './application/use-cases/ClientUseCases.js';
import { ClientController } from './presentation/controllers/ClientController.js';
import {
  CalculateQuotationPricingUseCase, CreateRateCardUseCase, DeleteRateCardUseCase,
  GetRateCardUseCase, ListRateCardsUseCase, UpdateRateCardUseCase
} from './application/use-cases/RateCardUseCases.js';
import { RateCardController } from './presentation/controllers/RateCardController.js';
import {
  AddMemberUseCase, GetMemberUseCase, ListMembersUseCase, ListOrganizationsUseCase,
  RegisterUseCase, UpdateMemberUseCase, UpdateOwnProfileUseCase
} from './application/use-cases/UserUseCases.js';
import { UserController } from './presentation/controllers/UserController.js';
import { ListAuditLogsUseCase } from './application/use-cases/AuditUseCases.js';
import { AuditController } from './presentation/controllers/AuditController.js';
import { PostgresSettingsRepository } from './infrastructure/database/repositories/PostgresSettingsRepository.js';
import { SettingsController } from './presentation/controllers/SettingsController.js';

export interface ServiceContainer {
  knowledgeRepository: PostgresKnowledgeRepository;
  proposalRepository: PostgresProposalRepository;
  authRepository: PostgresAuthRepository;
  leadRepository: PostgresLeadRepository;
  dashboardRepository: PostgresDashboardRepository;
  embeddingGateway: GeminiEmbeddingGateway;
  llmGateway: FastAPILMGateway;
  excelExporterService: ExcelProposalExporterService;
  pdfExporterService: PdfProposalExporterService;

  // RAG Use Cases
  searchHybridRAGUseCase: SearchHybridRAGUseCase;
  ingestDocumentUseCase: IngestDocumentUseCase;
  generateProposalUseCase: GenerateProposalUseCase;

  // Proposal Use Cases
  createProposalUseCase: CreateProposalUseCase;
  getProposalByIdUseCase: GetProposalByIdUseCase;
  listProposalsUseCase: ListProposalsUseCase;
  updateProposalUseCase: UpdateProposalUseCase;
  updateProposalSheetUseCase: UpdateProposalSheetUseCase;
  deleteProposalUseCase: DeleteProposalUseCase;
  exportProposalToExcelUseCase: ExportProposalToExcelUseCase;
  exportProposalToPdfUseCase: ExportProposalToPdfUseCase;
  generateProposalSheetsUseCase: GenerateProposalSheetsUseCase;
  generateProposalFromLeadUseCase: GenerateProposalFromLeadUseCase;

  // Presentation Controllers
  ragController: RAGController;
  proposalController: ProposalController;
  leadIntakeController: LeadIntakeController;
  authController: AuthController;
  dashboardController: DashboardController;
  knowledgeController: KnowledgeController;
  meetingRepository: PostgresMeetingRepository;
  meetingController: MeetingController;
  portalRepository: PostgresPortalRepository;
  portalController: PortalController;
  clientRepository: PostgresClientRepository;
  rateCardRepository: PostgresRateCardRepository;
  userRepository: PostgresUserRepository;
  auditRepository: PostgresAuditRepository;
  clientController: ClientController;
  rateCardController: RateCardController;
  userController: UserController;
  auditController: AuditController;
  settingsRepository: PostgresSettingsRepository;
  settingsController: SettingsController;
}

export function createContainer(): ServiceContainer {
  // 1. Infrastructure layer
  const knowledgeRepository = new PostgresKnowledgeRepository(dbPool);
  const proposalRepository = new PostgresProposalRepository(dbPool);
  const authRepository = new PostgresAuthRepository(dbPool);
  const leadRepository = new PostgresLeadRepository(dbPool);
  const dashboardRepository = new PostgresDashboardRepository(dbPool);
  const meetingRepository = new PostgresMeetingRepository(dbPool);
  const portalRepository = new PostgresPortalRepository(dbPool);
  const clientRepository = new PostgresClientRepository(dbPool);
  const rateCardRepository = new PostgresRateCardRepository(dbPool);
  const userRepository = new PostgresUserRepository(dbPool);
  const auditRepository = new PostgresAuditRepository(dbPool);
  const settingsRepository = new PostgresSettingsRepository(dbPool);
  const referenceValidator = new ReferenceValidator(clientRepository, userRepository);
  const embeddingGateway = new GeminiEmbeddingGateway();
  const llmGateway = new FastAPILMGateway();
  const excelExporterService = new ExcelProposalExporterService();
  const pdfExporterService = new PdfProposalExporterService();

  // 2. Application layer (Use Cases)
  const searchHybridRAGUseCase = new SearchHybridRAGUseCase(knowledgeRepository, embeddingGateway);
  const ingestDocumentUseCase = new IngestDocumentUseCase(knowledgeRepository, embeddingGateway);
  const generateProposalUseCase = new GenerateProposalUseCase(searchHybridRAGUseCase, llmGateway);
  const analyzeLeadIntakeUseCase = new AnalyzeLeadIntakeUseCase(llmGateway);
  const createLeadUseCase = new CreateLeadUseCase(leadRepository, referenceValidator, auditRepository);
  const saveQualificationUseCase = new SaveQualificationUseCase(leadRepository, auditRepository);
  const qualifyLeadUseCase = new QualifyLeadUseCase(leadRepository, llmGateway, saveQualificationUseCase);
  const listLeadsUseCase = new ListLeadsUseCase(leadRepository);
  const getLeadUseCase = new GetLeadUseCase(leadRepository);
  const updateLeadUseCase = new UpdateLeadUseCase(leadRepository, referenceValidator, auditRepository);
  const updateLeadStatusUseCase = new UpdateLeadStatusUseCase(leadRepository, auditRepository);
  const deleteLeadUseCase = new DeleteLeadUseCase(leadRepository, auditRepository);
  const getLatestQualificationUseCase = new GetLatestQualificationUseCase(leadRepository);
  const loginUseCase = new LoginUseCase(authRepository, dbPool, auditRepository);
  const refreshSessionUseCase = new RefreshSessionUseCase(authRepository);
  const logoutUseCase = new LogoutUseCase(authRepository);
  const getCurrentUserUseCase = new GetCurrentUserUseCase(authRepository);
  const forgotPasswordUseCase = new ForgotPasswordUseCase(authRepository);
  const resetPasswordUseCase = new ResetPasswordUseCase(authRepository);
  const registerUseCase = new RegisterUseCase(userRepository, authRepository, auditRepository);

  const createProposalUseCase = new CreateProposalUseCase(proposalRepository);
  const createProposalFromLeadUseCase = new CreateProposalFromLeadUseCase(leadRepository, createProposalUseCase);
  const getProposalByIdUseCase = new GetProposalByIdUseCase(proposalRepository);
  const listProposalsUseCase = new ListProposalsUseCase(proposalRepository);
  const updateProposalUseCase = new UpdateProposalUseCase(proposalRepository);
  const updateProposalSheetUseCase = new UpdateProposalSheetUseCase(proposalRepository);
  const deleteProposalUseCase = new DeleteProposalUseCase(proposalRepository);
  const exportProposalToExcelUseCase = new ExportProposalToExcelUseCase(proposalRepository, excelExporterService);
  const exportProposalToPdfUseCase = new ExportProposalToPdfUseCase(proposalRepository, pdfExporterService);
  const submitProposalForReviewUseCase = new SubmitProposalForReviewUseCase(proposalRepository);
  const generateProposalSheetsUseCase = new GenerateProposalSheetsUseCase(
    proposalRepository, leadRepository, meetingRepository, searchHybridRAGUseCase, llmGateway, rateCardRepository, clientRepository
  );

  // 3. Presentation layer (Controllers)
  const ragController = new RAGController(
    searchHybridRAGUseCase,
    ingestDocumentUseCase,
    generateProposalUseCase
  );

  const generateProposalFromLeadUseCase = new GenerateProposalFromLeadUseCase(
    proposalRepository,
    searchHybridRAGUseCase,
    llmGateway,
    dbPool
  );

  const generateUIDesignBriefUseCase = new GenerateUIDesignBriefUseCase(proposalRepository, llmGateway);

  const proposalController = new ProposalController(
    createProposalUseCase,
    createProposalFromLeadUseCase,
    getProposalByIdUseCase,
    listProposalsUseCase,
    updateProposalUseCase,
    updateProposalSheetUseCase,
    deleteProposalUseCase,
    exportProposalToExcelUseCase,
    generateProposalSheetsUseCase,
    exportProposalToPdfUseCase,
    submitProposalForReviewUseCase,
    generateProposalFromLeadUseCase,
    generateUIDesignBriefUseCase,
    llmGateway
  );
  const leadIntakeController = new LeadIntakeController(
    analyzeLeadIntakeUseCase,
    createLeadUseCase,
    qualifyLeadUseCase,
    listLeadsUseCase,
    getLeadUseCase,
    updateLeadUseCase,
    updateLeadStatusUseCase,
    deleteLeadUseCase,
    getLatestQualificationUseCase,
    dbPool,
    auditRepository
  );
  const googleOAuthService = new GoogleOAuthService();
  const googleOAuthLoginUseCase = new GoogleOAuthLoginUseCase(authRepository, userRepository, auditRepository);
  const authController = new AuthController(
    loginUseCase,
    refreshSessionUseCase,
    logoutUseCase,
    getCurrentUserUseCase,
    forgotPasswordUseCase,
    resetPasswordUseCase,
    registerUseCase,
    authRepository,
    dbPool,
    googleOAuthService,
    googleOAuthLoginUseCase
  );
  const dashboardController = new DashboardController(
    new GetDashboardOverviewUseCase(dashboardRepository),
    new ListDashboardLeadsUseCase(dashboardRepository),
    new ListDashboardActivityUseCase(dashboardRepository),
    new GetDashboardAdminAnalyticsUseCase(dashboardRepository)
  );
  const knowledgeController = new KnowledgeController(
    ingestDocumentUseCase,
    new ListKnowledgeDocumentsUseCase(knowledgeRepository),
    new GetKnowledgeDocumentUseCase(knowledgeRepository),
    new DeleteKnowledgeDocumentUseCase(knowledgeRepository),
    new AskKnowledgeUseCase(searchHybridRAGUseCase, llmGateway)
  );
  const meetingController = new MeetingController(
    new ListLeadMeetingsUseCase(meetingRepository, leadRepository),
    new CreateMeetingUseCase(meetingRepository, leadRepository),
    new GetMeetingUseCase(meetingRepository),
    new SaveMeetingTranscriptUseCase(meetingRepository),
    new AnalyzeMeetingUseCase(meetingRepository, leadRepository, llmGateway),
    new UpdateMeetingStatusUseCase(meetingRepository),
    dbPool
  );
  const getPortalProposalUseCase = new GetPortalProposalUseCase(proposalRepository, settingsRepository);
  const portalController = new PortalController(
    new CreatePortalSessionUseCase(portalRepository, proposalRepository, settingsRepository),
    getPortalProposalUseCase,
    new AskPortalProposalUseCase(proposalRepository, llmGateway, settingsRepository),
    new ListPortalCommentsUseCase(portalRepository),
    new CreatePortalCommentUseCase(portalRepository, proposalRepository, settingsRepository),
    new ListPortalMaterialsUseCase(portalRepository),
    new ExportPortalProposalPdfUseCase(exportProposalToPdfUseCase, getPortalProposalUseCase, auditRepository),
    new RevokePortalSessionUseCase(portalRepository),
    new CreatePortalMaterialUseCase(portalRepository),
    new DeletePortalMaterialUseCase(portalRepository),
    new ListProposalPortalSessionsUseCase(portalRepository, proposalRepository),
    new ListProposalPortalMaterialsUseCase(portalRepository, proposalRepository),
    new ListStaffPortalCommentsUseCase(portalRepository)
  );

  const clientController = new ClientController(
    new CreateClientUseCase(clientRepository, auditRepository),
    new ListClientsUseCase(clientRepository),
    new GetClientUseCase(clientRepository),
    new UpdateClientUseCase(clientRepository, auditRepository),
    new UpdateClientContactUseCase(clientRepository, auditRepository),
    new DeleteClientUseCase(clientRepository, auditRepository),
    new ListClientLeadsUseCase(clientRepository, leadRepository)
  );
  const rateCardController = new RateCardController(
    new CreateRateCardUseCase(rateCardRepository, auditRepository),
    new ListRateCardsUseCase(rateCardRepository),
    new GetRateCardUseCase(rateCardRepository),
    new UpdateRateCardUseCase(rateCardRepository, auditRepository),
    new DeleteRateCardUseCase(rateCardRepository, auditRepository),
    new CalculateQuotationPricingUseCase(rateCardRepository, auditRepository, proposalRepository)
  );
  const userController = new UserController(
    new ListOrganizationsUseCase(userRepository),
    new ListMembersUseCase(userRepository),
    new GetMemberUseCase(userRepository),
    new AddMemberUseCase(userRepository, authRepository, auditRepository),
    new UpdateMemberUseCase(userRepository, auditRepository),
    new UpdateOwnProfileUseCase(authRepository, userRepository, auditRepository)
  );
  const auditController = new AuditController(new ListAuditLogsUseCase(auditRepository));
  const settingsController = new SettingsController(settingsRepository, authRepository, auditRepository);


  return {
    knowledgeRepository,
    proposalRepository,
    authRepository,
    leadRepository,
    dashboardRepository,
    embeddingGateway,
    llmGateway,
    excelExporterService,
    pdfExporterService,

    searchHybridRAGUseCase,
    ingestDocumentUseCase,
    generateProposalUseCase,
    createProposalUseCase,
    getProposalByIdUseCase,
    listProposalsUseCase,
    updateProposalUseCase,
    updateProposalSheetUseCase,
    deleteProposalUseCase,
    exportProposalToExcelUseCase,
    exportProposalToPdfUseCase,
    generateProposalSheetsUseCase,
    generateProposalFromLeadUseCase,

    ragController,
    proposalController,
    leadIntakeController,
    authController,
    dashboardController,
    knowledgeController,
    meetingRepository,
    meetingController,
    portalRepository,
    portalController,
    clientRepository,
    rateCardRepository,
    userRepository,
    auditRepository,
    clientController,
    rateCardController,
    userController,
    auditController,
    settingsRepository,
    settingsController
  };
}

export const container = createContainer();
