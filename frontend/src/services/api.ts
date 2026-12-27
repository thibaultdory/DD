import axios from 'axios';
import { 
  User, 
  Task, 
  Privilege, 
  RuleViolation, 
  Contract, 
  Wallet, 
  WalletTransaction,
  Rule,
  AnalyticsResponse,
  Vacation
} from '../types';
import { 
  mockUsers, 
  mockTasks, 
  mockPrivileges, 
  mockRuleViolations, 
  mockContracts, 
  mockWallets,
  mockWalletTransactions,
  mockRules,

} from '../mocks/mockData';

// Configuration pour basculer entre les données mock et l'API réelle
const USE_MOCK_DATA = false;
// Use environment variable with a more appropriate fallback for development
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:56000/api';

// Créer une instance axios pour l'API réelle
const api = axios.create({
  withCredentials: true,
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});
let csrfToken: string | null = null;

api.interceptors.request.use((config) => {
  if (csrfToken && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers.set('X-CSRF-Token', csrfToken);
  }
  return config;
});
export { API_BASE_URL };

// Événements pour notifier les changements de données
type DataChangeListener = () => void;
const listeners: { [key: string]: DataChangeListener[] } = {
  tasks: [],
  privileges: [],
  violations: [],
  vacations: [],
  contracts: [],
  wallets: []
};

export const vacationService = {
  subscribe(listener: DataChangeListener) {
    listeners.vacations.push(listener);
    return () => {
      const index = listeners.vacations.indexOf(listener);
      if (index !== -1) listeners.vacations.splice(index, 1);
    };
  },

  async getVacations(startDate?: string, endDate?: string): Promise<Vacation[]> {
    if (USE_MOCK_DATA) return [];
    const response = await api.get('/vacations', {
      params: { start_date: startDate, end_date: endDate }
    });
    return response.data;
  },

  async createVacation(vacation: Pick<Vacation, 'title' | 'startDate' | 'endDate'>): Promise<Vacation> {
    const response = await api.post('/vacations', vacation);
    notifyChange('vacations');
    return response.data;
  },

  async updateVacation(vacationId: string, updates: Partial<Pick<Vacation, 'title' | 'startDate' | 'endDate'>>): Promise<Vacation> {
    const response = await api.put(`/vacations/${vacationId}`, updates);
    notifyChange('vacations');
    return response.data;
  },

  async deleteVacation(vacationId: string): Promise<void> {
    await api.delete(`/vacations/${vacationId}`);
    notifyChange('vacations');
  }
};

// Fonction pour notifier les changements
const notifyChange = (dataType: string) => {
  if (listeners[dataType]) {
    listeners[dataType].forEach(listener => listener());
  }
};

// Service d'authentification
export const authService = {
  // Connexion avec Google OAuth
  async loginWithGoogle(): Promise<User | null> {
    if (USE_MOCK_DATA) {
      // Simuler une connexion réussie avec le premier parent
      return mockUsers[0];
    }
    
    const response = await api.get('/auth/google');
    return response.data;
  },

  // Récupérer l'utilisateur actuel
  async getCurrentUser(): Promise<User | null> {
    if (USE_MOCK_DATA) {
      return mockUsers[0];
    }
    
    const response = await api.get('/auth/me');
    return response.data;
  },

  async getSession(): Promise<{ user: User | null; family: User[]; csrfToken?: string }> {
    if (USE_MOCK_DATA) {
      return { user: mockUsers[0], family: mockUsers };
    }

    const response = await api.get('/auth/session');
    csrfToken = response.data.csrfToken || null;
    return response.data;
  },

  // Récupérer tous les membres de la famille
  async getFamilyMembers(): Promise<User[]> {
    if (USE_MOCK_DATA) {
      return mockUsers;
    }
    
    const response = await api.get('/users/family');
    return response.data;
  },

  // Déconnexion
  async logout(): Promise<void> {
    if (USE_MOCK_DATA) {
      return;
    }
    
    await api.post('/auth/logout');
  }
};

// Service de gestion des règles
export const ruleService = {
  // Récupérer toutes les règles
  async getRules(): Promise<Rule[]> {
    if (USE_MOCK_DATA) {
      return mockRules;
    }
    
    const response = await api.get('/rules');
    return response.data;
  },

  // Récupérer une règle par ID
  async getRule(ruleId: string): Promise<Rule | null> {
    if (USE_MOCK_DATA) {
      const rule = mockRules.find(r => r.id === ruleId);
      return rule || null;
    }
    
    const response = await api.get(`/rules/${ruleId}`);
    return response.data;
  },

  // Créer une nouvelle règle (parents uniquement)
  async createRule(rule: Omit<Rule, 'id' | 'active'>): Promise<Rule> {
    if (USE_MOCK_DATA) {
      const newRule: Rule = {
        ...rule,
        id: `rule${mockRules.length + 1}`,
        active: true
      };
      mockRules.push(newRule);
      return newRule;
    }
    
    const response = await api.post('/rules', rule);
    return response.data;
  },

  // Mettre à jour une règle (parents uniquement)
  async updateRule(ruleId: string, updates: Partial<Rule>): Promise<Rule> {
    if (USE_MOCK_DATA) {
      const index = mockRules.findIndex(r => r.id === ruleId);
      if (index !== -1) {
        mockRules[index] = { ...mockRules[index], ...updates };
        return mockRules[index];
      }
      throw new Error('Rule not found');
    }
    
    const response = await api.put(`/rules/${ruleId}`, updates);
    return response.data;
  },

  // Supprimer une règle (parents uniquement)
  async deleteRule(ruleId: string): Promise<void> {
    if (USE_MOCK_DATA) {
      const index = mockRules.findIndex(r => r.id === ruleId);
      if (index !== -1) {
        mockRules.splice(index, 1);
        return;
      }
      throw new Error('Rule not found');
    }
    
    await api.delete(`/rules/${ruleId}`);
  }
};

// Service de gestion des tâches
export const taskService = {
  // S'abonner aux changements de tâches
  subscribe(listener: DataChangeListener) {
    listeners.tasks.push(listener);
    return () => {
      const index = listeners.tasks.indexOf(listener);
      if (index !== -1) {
        listeners.tasks.splice(index, 1);
      }
    };
  },

  // Récupérer toutes les tâches avec pagination
  async getTasks(page: number = 1, limit: number = 10): Promise<{ tasks: Task[], total: number }> {
    if (USE_MOCK_DATA) {
      // Sort tasks by due date (oldest first)
      const sortedTasks = [...mockTasks].sort((a, b) => 
        new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      );
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedTasks = sortedTasks.slice(start, end);
      return {
        tasks: paginatedTasks,
        total: mockTasks.length
      };
    }
    const response = await api.get('/tasks', {
      params: { page, limit }
    });
    return response.data;
  },

  // Récupérer une seule tâche par ID
  async getTask(taskId: string): Promise<Task> {
    if (USE_MOCK_DATA) {
      const task = mockTasks.find(t => t.id === taskId);
      if (!task) {
        throw new Error('Task not found');
      }
      return task;
    }

    const response = await api.get(`/tasks/id/${taskId}`);
    return response.data;
  },

  // Récupérer les tâches d'un utilisateur spécifique avec pagination
  async getUserTasks(userId: string, page: number = 1, limit: number = 10): Promise<{ tasks: Task[], total: number }> {
    if (USE_MOCK_DATA) {
      const userTasks = mockTasks.filter(task => task.assignedTo.includes(userId));
      // Sort tasks by due date (oldest first)
      const sortedTasks = userTasks.sort((a, b) => 
        new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      );
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedTasks = sortedTasks.slice(start, end);
      return {
        tasks: paginatedTasks,
        total: userTasks.length
      };
    }
    const response = await api.get(`/tasks/user/${userId}`, {
      params: { page, limit }
    });
    return response.data;
  },

  // Récupérer les tâches pour une date spécifique
  async getTasksForDate(date: string): Promise<Task[]> {
    if (USE_MOCK_DATA) {
      return mockTasks.filter(task => task.dueDate === date);
    }
    
    const response = await api.get(`/tasks/date/${date}`);
    return response.data;
  },

  // Créer une nouvelle tâche (parents uniquement)
  async createTask(task: Omit<Task, 'id' | 'createdAt'>): Promise<Task> {
    if (USE_MOCK_DATA) {
      const newTask: Task = {
        ...task,
        id: `task${mockTasks.length + 1}`,
        createdAt: new Date().toISOString().split('T')[0]
      };
      mockTasks.push(newTask);
      notifyChange('tasks');
      return newTask;
    }
    
    const response = await api.post('/tasks', task);
    notifyChange('tasks');
    return response.data;
  },

  // Mettre à jour une tâche
  async updateTask(taskId: string, updates: Partial<Task>): Promise<Task> {
    if (USE_MOCK_DATA) {
      const index = mockTasks.findIndex(t => t.id === taskId);
      if (index !== -1) {
        mockTasks[index] = { ...mockTasks[index], ...updates };
        notifyChange('tasks');
        return mockTasks[index];
      }
      throw new Error('Task not found');
    }
    
    const response = await api.put(`/tasks/${taskId}`, updates);
    notifyChange('tasks');
    return response.data;
  },

  // Marquer une tâche comme terminée
  async completeTask(taskId: string): Promise<Task> {
    if (USE_MOCK_DATA) {
      const index = mockTasks.findIndex(t => t.id === taskId);
      if (index !== -1) {
        mockTasks[index].completed = true;
        notifyChange('tasks');
        return mockTasks[index];
      }
      throw new Error('Task not found');
    }
    
    const response = await api.put(`/tasks/${taskId}/complete`);
    notifyChange('tasks');
    
    return response.data;
  },


  // Marquer une tâche comme non terminée
  async uncompleteTask(taskId: string): Promise<Task> {
    if (USE_MOCK_DATA) {
      const index = mockTasks.findIndex(t => t.id === taskId);
      if (index !== -1) {
        mockTasks[index].completed = false;
        notifyChange('tasks');
        return mockTasks[index];
      }
      throw new Error('Task not found');
    }
    
    // Utiliser updateTask pour marquer comme non terminée
    const response = await api.put(`/tasks/${taskId}`, { completed: false });
    notifyChange('tasks');
    return response.data;
  },

  // Supprimer une tâche (parents uniquement)
  async deleteTask(
    taskId: string,
    deleteFuture: boolean = false,
    deleteSeries: boolean = false,
    deleteMatching: boolean = false,
  ): Promise<void> {
    if (USE_MOCK_DATA) {
      const index = mockTasks.findIndex(t => t.id === taskId);
      if (index !== -1) {
        const selectedTask = mockTasks[index];
        const selectedAssignees = [...selectedTask.assignedTo].sort().join(',');
        const normalizedTitle = selectedTask.title.trim().toLocaleLowerCase('fr');
        const seriesParentId = selectedTask.parentTaskId || (selectedTask.isRecurring ? selectedTask.id : undefined);

        for (let i = mockTasks.length - 1; i >= 0; i -= 1) {
          const candidate = mockTasks[i];
          const sameAssignees = [...candidate.assignedTo].sort().join(',') === selectedAssignees;
          const sameTitle = candidate.title.trim().toLocaleLowerCase('fr') === normalizedTitle;
          const deleteCandidate = deleteSeries && seriesParentId
            ? candidate.id === seriesParentId || candidate.parentTaskId === seriesParentId
            : deleteMatching
              ? !candidate.isRecurring && !candidate.parentTaskId && sameTitle && sameAssignees
              : candidate.id === taskId;

          if (deleteCandidate) mockTasks.splice(i, 1);
        }
        notifyChange('tasks');
        return;
      }
      throw new Error('Task not found');
    }
    
    await api.delete(`/tasks/${taskId}`, {
      params: {
        delete_future: deleteFuture,
        delete_series: deleteSeries,
        delete_matching: deleteMatching,
      }
    });
    notifyChange('tasks');
  },

  // Récupérer toutes les tâches pour la vue calendrier avec permissions
  async getTasksForCalendar(): Promise<Task[]> {
    if (USE_MOCK_DATA) {
      return [...mockTasks]; // Return all tasks for calendar view
    }
    
    const response = await api.get('/tasks/calendar');
    return response.data;
  },

  // Récupérer les tâches pour la vue calendrier dans une plage de dates
  async getTasksForCalendarRange(startDate: string, endDate: string): Promise<Task[]> {
    if (USE_MOCK_DATA) {
      return mockTasks.filter(task => task.dueDate >= startDate && task.dueDate <= endDate);
    }
    
    const response = await api.get('/tasks/calendar/range', {
      params: { start_date: startDate, end_date: endDate }
    });
    return response.data;
  }
};

// Service de gestion des privilèges
export const privilegeService = {
  // S'abonner aux changements de privilèges
  subscribe(listener: DataChangeListener) {
    listeners.privileges.push(listener);
    return () => {
      const index = listeners.privileges.indexOf(listener);
      if (index !== -1) {
        listeners.privileges.splice(index, 1);
      }
    };
  },

  // Récupérer tous les privilèges avec pagination
  async getPrivileges(page: number = 1, limit: number = 10): Promise<{ privileges: Privilege[], total: number }> {
    if (USE_MOCK_DATA) {
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedPrivileges = [...mockPrivileges].slice(start, end);
      return {
        privileges: paginatedPrivileges,
        total: mockPrivileges.length
      };
    }
    
    const response = await api.get('/privileges', {
      params: { page, limit }
    });
    return response.data;
  },

  // Récupérer les privilèges d'un utilisateur spécifique avec pagination
  async getUserPrivileges(userId: string, page: number = 1, limit: number = 10): Promise<{ privileges: Privilege[], total: number }> {
    if (USE_MOCK_DATA) {
      const userPrivileges = mockPrivileges.filter(priv => priv.assignedTo === userId);
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedPrivileges = userPrivileges.slice(start, end);
      return {
        privileges: paginatedPrivileges,
        total: userPrivileges.length
      };
    }
    
    const response = await api.get(`/privileges/user/${userId}`, {
      params: { page, limit }
    });
    return response.data;
  },

  // Récupérer les privilèges pour une date spécifique
  async getPrivilegesForDate(date: string): Promise<Privilege[]> {
    if (USE_MOCK_DATA) {
      return mockPrivileges.filter(priv => priv.date === date);
    }
    
    const response = await api.get(`/privileges/date/${date}`);
    return response.data;
  },

  // Créer un nouveau privilège (parents uniquement)
  async createPrivilege(privilege: Omit<Privilege, 'id'>): Promise<Privilege> {
    if (USE_MOCK_DATA) {
      const newPrivilege: Privilege = {
        ...privilege,
        id: `priv${mockPrivileges.length + 1}`
      };
      mockPrivileges.push(newPrivilege);
      notifyChange('privileges');
      return newPrivilege;
    }
    
    const response = await api.post('/privileges', privilege);
    notifyChange('privileges');
    return response.data;
  },

  // Mettre à jour un privilège (parents uniquement)
  async updatePrivilege(privilegeId: string, updates: Partial<Privilege>): Promise<Privilege> {
    if (USE_MOCK_DATA) {
      const index = mockPrivileges.findIndex(p => p.id === privilegeId);
      if (index !== -1) {
        mockPrivileges[index] = { ...mockPrivileges[index], ...updates };
        notifyChange('privileges');
        return mockPrivileges[index];
      }
      throw new Error('Privilege not found');
    }
    
    const response = await api.put(`/privileges/${privilegeId}`, updates);
    notifyChange('privileges');
    return response.data;
  },

  // Supprimer un privilège (parents uniquement)
  async deletePrivilege(privilegeId: string): Promise<void> {
    if (USE_MOCK_DATA) {
      const index = mockPrivileges.findIndex(p => p.id === privilegeId);
      if (index !== -1) {
        mockPrivileges.splice(index, 1);
        notifyChange('privileges');
        return;
      }
      throw new Error('Privilege not found');
    }
    
    await api.delete(`/privileges/${privilegeId}`);
    notifyChange('privileges');
  },

  // Récupérer tous les privilèges pour la vue calendrier avec permissions
  async getPrivilegesForCalendar(): Promise<Privilege[]> {
    if (USE_MOCK_DATA) {
      return [...mockPrivileges]; // Return all privileges for calendar view
    }
    
    const response = await api.get('/privileges/calendar');
    return response.data;
  },

  // Récupérer les privilèges pour la vue calendrier dans une plage de dates
  async getPrivilegesForCalendarRange(startDate: string, endDate: string): Promise<Privilege[]> {
    if (USE_MOCK_DATA) {
      return mockPrivileges.filter(privilege => privilege.date >= startDate && privilege.date <= endDate);
    }
    
    const response = await api.get('/privileges/calendar/range', {
      params: { start_date: startDate, end_date: endDate }
    });
    return response.data;
  }
};

// Service de gestion des infractions aux règles
export const ruleViolationService = {
  // S'abonner aux changements d'infractions
  subscribe(listener: DataChangeListener) {
    listeners.violations.push(listener);
    return () => {
      const index = listeners.violations.indexOf(listener);
      if (index !== -1) {
        listeners.violations.splice(index, 1);
      }
    };
  },

  // Récupérer toutes les infractions avec pagination
  async getRuleViolations(page: number = 1, limit: number = 10): Promise<{ violations: RuleViolation[], total: number }> {
    if (USE_MOCK_DATA) {
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedViolations = [...mockRuleViolations].slice(start, end);
      return {
        violations: paginatedViolations,
        total: mockRuleViolations.length
      };
    }
    
    const response = await api.get('/rule-violations', {
      params: { page, limit }
    });
    if (!Array.isArray(response.data)) {
      return {
        violations: response.data.violations || [],
        total: response.data.total || 0
      };
    }

    const violations = response.data;
    const total = violations.length;
    const paginatedViolations = violations.slice((page - 1) * limit, page * limit);
    
    return {
      violations: paginatedViolations,
      total: total
    };
    // return response.data;
  },

  // Récupérer les infractions d'un enfant spécifique avec pagination
  async getChildRuleViolations(childId: string, page: number = 1, limit: number = 10): Promise<{ violations: RuleViolation[], total: number }> {
    if (USE_MOCK_DATA) {
      const childViolations = mockRuleViolations.filter(violation => violation.childId === childId);
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedViolations = childViolations.slice(start, end);
      return {
        violations: paginatedViolations,
        total: childViolations.length
      };
    }
    
    const response = await api.get(`/rule-violations/child/${childId}`, {
      params: { page, limit }
    });
    if (!Array.isArray(response.data)) {
      return {
        violations: response.data.violations || [],
        total: response.data.total || 0
      };
    }

    const violations = response.data;
    const total = violations.length;
    const paginatedViolations = violations.slice((page - 1) * limit, page * limit);
    
    return {
      violations: paginatedViolations,
      total: total
    };
    // return response.data;
  },

  // Récupérer les infractions pour une date spécifique
  async getRuleViolationsForDate(date: string): Promise<RuleViolation[]> {
    if (USE_MOCK_DATA) {
      return mockRuleViolations.filter(violation => violation.date === date);
    }
    
    const response = await api.get(`/rule-violations/date/${date}`);
    return response.data;
  },

  // Créer une nouvelle infraction (parents uniquement)
  async createRuleViolation(violation: Omit<RuleViolation, 'id'>): Promise<RuleViolation> {
    if (USE_MOCK_DATA) {
      const newViolation: RuleViolation = {
        ...violation,
        id: `violation${mockRuleViolations.length + 1}`
      };
      mockRuleViolations.push(newViolation);
      notifyChange('violations');
      notifyChange('wallets');
      return newViolation;
    }
    
    const response = await api.post('/rule-violations', violation);
    notifyChange('violations');
    // Creating a violation can also create/update wallet transactions (penalties)
    notifyChange('wallets');
    return response.data;
  },

  // Supprimer une infraction (parents uniquement)
  async deleteRuleViolation(violationId: string): Promise<void> {
    if (USE_MOCK_DATA) {
      const index = mockRuleViolations.findIndex(v => v.id === violationId);
      if (index !== -1) {
        mockRuleViolations.splice(index, 1);
        notifyChange('violations');
        notifyChange('wallets');
        return;
      }
      throw new Error('Rule violation not found');
    }
    
    await api.delete(`/rule-violations/${violationId}`);
    notifyChange('violations');
    // Deleting a violation can also refund/update wallet transactions (penalties)
    notifyChange('wallets');
  },

  // Récupérer toutes les infractions pour la vue calendrier avec permissions
  async getRuleViolationsForCalendar(): Promise<RuleViolation[]> {
    if (USE_MOCK_DATA) {
      return [...mockRuleViolations]; // Return all violations for calendar view
    }
    
    const response = await api.get('/rule-violations/calendar');
    return response.data;
  },

  // Récupérer les infractions pour la vue calendrier dans une plage de dates
  async getRuleViolationsForCalendarRange(startDate: string, endDate: string): Promise<RuleViolation[]> {
    if (USE_MOCK_DATA) {
      return mockRuleViolations.filter(violation => violation.date >= startDate && violation.date <= endDate);
    }
    
    const response = await api.get('/rule-violations/calendar/range', {
      params: { start_date: startDate, end_date: endDate }
    });
    return response.data;
  }
};

// Interface for contract creation/update (uses ruleIds)
interface ContractCreateData {
  title: string;
  childId: string;
  parentId: string;
  ruleIds: string[];
  dailyReward: number;
  infractionCost: number;
  startDate: string;
  endDate: string;
}

interface ContractUpdateData {
  title?: string;
  childId?: string;
  parentId?: string;
  ruleIds?: string[];
  dailyReward?: number;
  infractionCost?: number;
  startDate?: string;
  endDate?: string;
  active?: boolean;
}

// Service de gestion des contrats
export const contractService = {
  // S'abonner aux changements de contrats
  subscribe(listener: DataChangeListener) {
    listeners.contracts.push(listener);
    return () => {
      const index = listeners.contracts.indexOf(listener);
      if (index !== -1) {
        listeners.contracts.splice(index, 1);
      }
    };
  },

  // Récupérer tous les contrats
  async getContracts(): Promise<Contract[]> {
    if (USE_MOCK_DATA) {
      return [...mockContracts]; // Retourne une copie pour éviter les modifications directes
    }
    
    const response = await api.get('/contracts');
    return response.data;
  },

  // Récupérer un contrat spécifique
  async getContract(contractId: string): Promise<Contract> {
    if (USE_MOCK_DATA) {
      const contract = mockContracts.find(c => c.id === contractId);
      if (!contract) {
        throw new Error('Contract not found');
      }
      return { ...contract }; // Retourne une copie pour éviter les modifications directes
    }
    
    const response = await api.get(`/contracts/${contractId}`);
    return response.data;
  },

  // Récupérer les contrats d'un enfant spécifique
  async getChildContracts(childId: string): Promise<Contract[]> {
    if (USE_MOCK_DATA) {
      return mockContracts.filter(contract => contract.childId === childId);
    }
    
    const response = await api.get(`/contracts/child/${childId}`);
    return response.data;
  },

  // Créer un nouveau contrat (parents uniquement)
  async createContract(contractData: ContractCreateData): Promise<Contract> {
    if (USE_MOCK_DATA) {
      // For mock data, convert ruleIds to rules
      const rules = mockRules.filter(rule => contractData.ruleIds.includes(rule.id));
      const newContract: Contract = {
        id: `contract${mockContracts.length + 1}`,
        title: contractData.title,
        childId: contractData.childId,
        parentId: contractData.parentId,
        rules: rules,
        dailyReward: contractData.dailyReward,
        infractionCost: contractData.infractionCost ?? 0,
        startDate: contractData.startDate,
        endDate: contractData.endDate,
        active: true
      };
      mockContracts.push(newContract);
      notifyChange('contracts');
      return newContract;
    }
    
    const response = await api.post('/contracts', contractData);
    return response.data;
  },

  // Mettre à jour un contrat (parents uniquement)
  async updateContract(contractId: string, updates: ContractUpdateData): Promise<Contract> {
    if (USE_MOCK_DATA) {
      const index = mockContracts.findIndex(c => c.id === contractId);
      if (index !== -1) {
        const contract = mockContracts[index];
        // Handle ruleIds update
        if (updates.ruleIds) {
          const rules = mockRules.filter(rule => updates.ruleIds!.includes(rule.id));
          contract.rules = rules;
        }
        // Update other fields
        Object.keys(updates).forEach(key => {
          if (key !== 'ruleIds' && updates[key as keyof ContractUpdateData] !== undefined) {
            (contract as any)[key] = updates[key as keyof ContractUpdateData];
          }
        });
        notifyChange('contracts');
        return contract;
      }
      throw new Error('Contract not found');
    }
    
    const response = await api.put(`/contracts/${contractId}`, updates);
    return response.data;
  },

  // Désactiver un contrat (parents uniquement)
  async deactivateContract(contractId: string): Promise<Contract> {
    if (USE_MOCK_DATA) {
      const index = mockContracts.findIndex(c => c.id === contractId);
      if (index !== -1) {
        mockContracts[index].active = false;
        notifyChange('contracts');
        return mockContracts[index];
      }
      throw new Error('Contract not found');
    }
    
    const response = await api.put(`/contracts/${contractId}/deactivate`);
    return response.data;
  },

  // Supprimer un contrat (parents uniquement)
  async deleteContract(contractId: string): Promise<void> {
    if (USE_MOCK_DATA) {
      const index = mockContracts.findIndex(c => c.id === contractId);
      if (index !== -1) {
        mockContracts.splice(index, 1);
        notifyChange('contracts');
        return;
      }
      throw new Error('Contract not found');
    }
    
    await api.delete(`/contracts/${contractId}`);
    notifyChange('contracts');
  }
};

// Service de gestion des portefeuilles
export const walletService = {
  // S'abonner aux changements de portefeuilles
  subscribe(listener: DataChangeListener) {
    listeners.wallets.push(listener);
    return () => {
      const index = listeners.wallets.indexOf(listener);
      if (index !== -1) {
        listeners.wallets.splice(index, 1);
      }
    };
  },

  // Récupérer le portefeuille d'un enfant
  async getChildWallet(childId: string): Promise<Wallet> {
    if (USE_MOCK_DATA) {
      const wallet = mockWallets.find(w => w.childId === childId);
      if (!wallet) {
        throw new Error('Wallet not found');
      }
      return { ...wallet, transactions: [...wallet.transactions] }; // Retourne une copie pour éviter les modifications directes
    }
    
    const response = await api.get(`/wallets/${childId}`);
    return response.data;
  },

  // Récupérer les transactions d'un portefeuille
  async getWalletTransactions(childId: string): Promise<WalletTransaction[]> {
    if (USE_MOCK_DATA) {
      return mockWalletTransactions.filter(t => t.childId === childId);
    }
    
    const response = await api.get(`/wallets/${childId}/transactions`);
    return response.data;
  },

  // Convertir des euros virtuels en euros réels (parents uniquement)
  async convertToRealMoney(childId: string, amount: number, comment?: string): Promise<Wallet> {
    if (USE_MOCK_DATA) {
      const walletIndex = mockWallets.findIndex(w => w.childId === childId);
      if (walletIndex === -1) {
        throw new Error('Wallet not found');
      }
      
      const wallet = mockWallets[walletIndex];
      if (wallet.balance < amount) {
        throw new Error('Insufficient balance');
      }
      
      // Créer une nouvelle transaction
      const newTransaction: WalletTransaction = {
        id: `trans${mockWalletTransactions.length + 1}`,
        childId,
        amount: -amount,
        date: new Date().toISOString().split('T')[0],
        reason: comment && comment.trim() ? comment : 'Conversion en argent réel'
      };
      
      mockWalletTransactions.push(newTransaction);
      
      // Mettre à jour le solde
      wallet.balance -= amount;
      wallet.transactions.push(newTransaction);
      
      notifyChange('wallets');
      return { ...wallet, transactions: [...wallet.transactions] };
    }
    
    const response = await api.post(`/wallets/${childId}/convert`, { amount, comment });
    // Notify listeners so subscribed components (e.g., Wallet page) refresh automatically
    notifyChange('wallets');
    return response.data;
  },

  // Retraiter les récompenses journalières pour une plage de dates (parents uniquement)
  async reprocessRewards(startDate: string, endDate: string): Promise<{
    success: boolean;
    message: string;
    summary: {
      total_rewards_processed: number;
      total_rewards_skipped: number;
      total_amount_credited: number;
      days_processed: number;
    };
    daily_results: Array<{
      date: string;
      rewards_processed: number;
      rewards_skipped: number;
      total_amount_credited: number;
    }>;
  }> {
    if (USE_MOCK_DATA) {
      // Mock implementation for development
      return {
        success: true,
        message: `Reprocessed rewards from ${startDate} to ${endDate}`,
        summary: {
          total_rewards_processed: 2,
          total_rewards_skipped: 1,
          total_amount_credited: 3.0,
          days_processed: 2
        },
        daily_results: [
          {
            date: startDate,
            rewards_processed: 1,
            rewards_skipped: 0,
            total_amount_credited: 1.5
          },
          {
            date: endDate,
            rewards_processed: 1,
            rewards_skipped: 1,
            total_amount_credited: 1.5
          }
        ]
      };
    }
    
    const response = await api.post('/admin/reprocess-rewards', {
      startDate,
      endDate
    });
    notifyChange('wallets');
    return response.data;
  }
};

// ---------------------------------------------------------------------------
// Analytics Service
// ---------------------------------------------------------------------------
export const analyticsService = {
  async getMonthlyAnalytics(month?: string, childId?: string) {
    if (USE_MOCK_DATA) {
      // Return dummy data for development
      return {
        perfectDays: { current: 20, previous: 15 },
        longestStreak: { current: 5, previous: 4 },
        taskCompletionRate: { current: 92, previous: 88 },
        infractions: { current: 3, previous: 6 },
        privilegesEarned: { current: 8, previous: 7 },
        rewardsEarned: { current: 30, previous: 25 },
      } as AnalyticsResponse;
    }

    const response = await api.get('/analytics/monthly', {
      params: { month, child_id: childId },
    });
    return response.data as AnalyticsResponse;
  },
};
