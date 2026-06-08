require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/database');
const {
  User,
  Project,
  Task,
  Milestone,
  Document,
  Approval,
  Resource,
} = require('../models');
const { ROLES, APPROVAL_WORKFLOW } = require('./constants');

const solarProjects = [
  { name: 'Mesa Verde Residential Grid', client: 'Robert Vance', type: 'Residential', capacity: 12.5, location: 'Pune, Maharashtra' },
  { name: 'Apex Logistics Distribution Center', client: 'Apex Logistics Inc.', type: 'Commercial', capacity: 450, location: 'Tolleson, Arizona' },
  { name: 'Helix Biotech Campus Array', client: 'Helix Pharmaceuticals', type: 'Industrial', capacity: 1200, location: 'San Diego, California' },
  { name: 'Desert Vista Commercial Depot', client: 'Desert Vista LLC', type: 'Commercial', capacity: 150, location: 'Phoenix, Arizona' },
  { name: 'Sunrise Villas Community Solar', client: 'Sunrise Housing Society', type: 'Residential', capacity: 85, location: 'Nashik, Maharashtra' },
  { name: 'GreenTech Manufacturing Plant', client: 'GreenTech Industries', type: 'Industrial', capacity: 800, location: 'Ahmedabad, Gujarat' },
  { name: 'Riverdale Mall Rooftop', client: 'Riverdale Retail Group', type: 'Commercial', capacity: 320, location: 'Mumbai, Maharashtra' },
  { name: 'Patil Farm Off-Grid System', client: 'Suresh Patil', type: 'Residential', capacity: 8, location: 'Satara, Maharashtra' },
  { name: 'Metro Hospital Solar Backup', client: 'Metro Healthcare', type: 'Commercial', capacity: 275, location: 'Bangalore, Karnataka' },
  { name: 'Coastal Resort Hybrid Array', client: 'Coastal Resorts Ltd', type: 'Commercial', capacity: 180, location: 'Goa' },
  { name: 'TechPark Phase 2 Installation', client: 'TechPark Developers', type: 'Industrial', capacity: 950, location: 'Hyderabad, Telangana' },
  { name: 'Sharma Residence Net Metering', client: 'Priya Sharma', type: 'Residential', capacity: 6.5, location: 'Delhi NCR' },
  { name: 'Warehouse District Solar Farm', client: 'LogiHub Corp', type: 'Industrial', capacity: 1500, location: 'Chennai, Tamil Nadu' },
  { name: 'School Campus Microgrid', client: 'Delhi Public School', type: 'Commercial', capacity: 95, location: 'Jaipur, Rajasthan' },
  { name: 'Agro Processing Unit Solar', client: 'FarmFresh Agro', type: 'Industrial', capacity: 600, location: 'Nagpur, Maharashtra' },
  { name: 'Luxury Apartment Complex', client: 'Skyline Builders', type: 'Residential', capacity: 220, location: 'Pune, Maharashtra' },
  { name: 'Cold Storage Facility Solar', client: 'FreshCold Storage', type: 'Industrial', capacity: 400, location: 'Surat, Gujarat' },
  { name: 'Retail Chain Store Network', client: 'QuickMart Retail', type: 'Commercial', capacity: 55, location: 'Indore, MP' },
  { name: 'Village Electrification Project', client: 'Rural Development Board', type: 'Residential', capacity: 35, location: 'Vidarbha, Maharashtra' },
  { name: 'IT Campus Green Energy', client: 'InfoSys Campus', type: 'Commercial', capacity: 680, location: 'Bangalore, Karnataka' },
];

const taskTemplates = [
  'Conduct site survey and shading analysis',
  'Prepare single-line electrical diagram',
  'Obtain DISCOM net metering approval',
  'Procure solar panels and inverters',
  'Install mounting structures on rooftop',
  'Mount solar PV modules',
  'Complete DC cabling and combiner box wiring',
  'Install string inverter and AC disconnect',
  'Perform insulation resistance testing',
  'Commission system and verify generation',
  'Submit completion report to client',
  'Schedule preventive maintenance visit',
];

const milestoneTemplates = [
  'Site survey completed',
  'Design approval obtained',
  'Material procurement finalized',
  'Structure installation complete',
  'Panel mounting complete',
  'Electrical wiring and inverter installed',
  'Testing and commissioning done',
  'Grid connection approved',
  'Project handover to client',
];

const seed = async () => {
  try {
    await connectDB();

    console.log('Clearing existing data...');
    await Promise.all([
      User.deleteMany(),
      Project.deleteMany(),
      Task.deleteMany(),
      Milestone.deleteMany(),
      Document.deleteMany(),
      Approval.deleteMany(),
      Resource.deleteMany(),
    ]);

    console.log('Creating users...');
    const users = await User.create([
      { name: 'Sunita Sharma', email: 'admin@naturetek.com', password: 'Admin@123', role: ROLES.SUPER_ADMIN, department: 'Administration', status: 'Active' },
      { name: 'Rajesh Patil', email: 'rajesh.patil@naturetek.com', password: 'Manager@123', role: ROLES.PROJECT_MANAGER, department: 'Project Management', status: 'Active' },
      { name: 'Vivek Kulkarni', email: 'vivek.kulkarni@naturetek.com', password: 'Engineer@123', role: ROLES.SITE_ENGINEER, department: 'Engineering', status: 'Active' },
      { name: 'Amit Deshmukh', email: 'amit.deshmukh@naturetek.com', password: 'Engineer@123', role: ROLES.SITE_ENGINEER, department: 'Engineering', status: 'Active' },
      { name: 'Pooja Joshi', email: 'pooja.joshi@naturetek.com', password: 'Tech@123', role: ROLES.TECHNICIAN, department: 'Installation', status: 'Active' },
      { name: 'Rohan Mehta', email: 'rohan.mehta@naturetek.com', password: 'Tech@123', role: ROLES.TECHNICIAN, department: 'Installation', status: 'Active' },
      { name: 'Kavita Nair', email: 'kavita.nair@naturetek.com', password: 'Inventory@123', role: ROLES.INVENTORY_MANAGER, department: 'Inventory', status: 'Active' },
      { name: 'Sanjay Gupta', email: 'sanjay.gupta@naturetek.com', password: 'Manager@123', role: ROLES.PROJECT_MANAGER, department: 'Project Management', status: 'Active' },
      { name: 'Robert Vance', email: 'bob@vance.com', password: 'Client@123', role: ROLES.CLIENT, department: 'External', status: 'Active' },
      { name: 'Helix Admin', email: 'admin@helixpharma.com', password: 'Client@123', role: ROLES.CLIENT, department: 'External', status: 'Active' },
    ]);

    const managers = users.filter((u) => u.role === ROLES.PROJECT_MANAGER);
    const engineers = users.filter((u) => u.role === ROLES.SITE_ENGINEER);
    const technicians = users.filter((u) => u.role === ROLES.TECHNICIAN);

    console.log('Creating projects...');
    const statuses = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Maintenance'];
    const projects = [];

    for (let i = 0; i < solarProjects.length; i++) {
      const sp = solarProjects[i];
      const startDate = new Date(2026, Math.floor(Math.random() * 4), Math.floor(Math.random() * 28) + 1);
      const expectedEndDate = new Date(startDate);
      expectedEndDate.setDate(expectedEndDate.getDate() + 60 + Math.floor(Math.random() * 120));

      const status = statuses[i % statuses.length];
      let actualEndDate;
      if (status === 'Completed') {
        actualEndDate = new Date(expectedEndDate);
        actualEndDate.setDate(actualEndDate.getDate() + (Math.random() > 0.5 ? 0 : Math.floor(Math.random() * 10)));
      }

      const project = await Project.create({
        projectId: `PRJ-2026-${String(i + 1).padStart(3, '0')}`,
        projectName: sp.name,
        clientName: sp.client,
        projectType: sp.type,
        capacityKW: sp.capacity,
        location: sp.location,
        status,
        progress: status === 'Completed' ? 100 : Math.floor(Math.random() * 80) + 10,
        managerId: managers[i % managers.length]._id,
        startDate,
        expectedEndDate,
        actualEndDate,
        budget: sp.capacity * 50000 + Math.floor(Math.random() * 100000),
      });
      projects.push(project);
    }

    console.log('Creating tasks...');
    const taskStatuses = ['Pending', 'In Progress', 'Completed', 'Blocked'];
    const priorities = ['Low', 'Medium', 'High', 'Critical'];
    const tasks = [];

    for (let i = 0; i < 50; i++) {
      const project = projects[i % projects.length];
      const deadline = new Date(project.startDate);
      deadline.setDate(deadline.getDate() + Math.floor(Math.random() * 90) + 5);
      const status = taskStatuses[i % taskStatuses.length];

      const task = await Task.create({
        projectId: project._id,
        taskName: taskTemplates[i % taskTemplates.length],
        description: `Task for ${project.projectName} - ${taskTemplates[i % taskTemplates.length]}`,
        assignedTo: (i % 2 === 0 ? engineers : technicians)[i % 2]._id,
        priority: priorities[i % priorities.length],
        status,
        deadline,
        completedDate: status === 'Completed' ? new Date() : undefined,
      });
      tasks.push(task);
    }

    console.log('Creating milestones...');
    for (let i = 0; i < 30; i++) {
      const project = projects[i % projects.length];
      const dueDate = new Date(project.startDate);
      dueDate.setDate(dueDate.getDate() + (i % milestoneTemplates.length + 1) * 10);

      await Milestone.create({
        projectId: project._id,
        milestoneName: milestoneTemplates[i % milestoneTemplates.length],
        description: `Milestone for ${project.projectName}`,
        dueDate,
        completionPercent: i % 3 === 0 ? 100 : Math.floor(Math.random() * 80),
        status: i % 3 === 0 ? 'Completed' : i % 3 === 1 ? 'In Progress' : 'Pending',
      });
    }

    console.log('Creating approvals...');
    for (const project of projects.slice(0, 10)) {
      for (let j = 0; j < APPROVAL_WORKFLOW.length; j++) {
        const approvalType = APPROVAL_WORKFLOW[j];
        let status = 'Pending';
        if (j < 2) status = 'Approved';
        else if (j === 2 && Math.random() > 0.5) status = 'Approved';

        await Approval.create({
          projectId: project._id,
          approvalType,
          status,
          approvedBy: status !== 'Pending' ? managers[0]._id : undefined,
          remarks: status === 'Approved' ? 'Approved as per standards' : '',
        });
      }
    }

    console.log('Creating resources...');
    const resourceData = [
      { type: 'Engineer', name: 'Site Engineer Team Alpha', util: 85 },
      { type: 'Engineer', name: 'Site Engineer Team Beta', util: 60 },
      { type: 'Supervisor', name: 'Rajesh Supervisor Unit', util: 90 },
      { type: 'Supervisor', name: 'Field Supervisor Unit 2', util: 45 },
      { type: 'Installation Team', name: 'Installation Crew North', util: 75 },
      { type: 'Installation Team', name: 'Installation Crew South', util: 55 },
      { type: 'Vehicle', name: 'Tata Ace - NT-001', util: 70 },
      { type: 'Vehicle', name: 'Mahindra Bolero - NT-002', util: 40 },
      { type: 'Equipment', name: 'Scaffolding Set A', util: 65 },
      { type: 'Equipment', name: 'Crane Lift Unit 1', util: 30 },
      { type: 'Tool', name: 'Torque Wrench Set', util: 50 },
      { type: 'Tool', name: 'Multimeter Kit Pro', util: 80 },
      { type: 'Engineer', name: 'Electrical Engineer Pool', util: 95 },
      { type: 'Installation Team', name: 'Rapid Deploy Team', util: 100 },
      { type: 'Equipment', name: 'Panel Lifting Hoist', util: 25 },
    ];

    for (let i = 0; i < resourceData.length; i++) {
      const rd = resourceData[i];
      const assigned = i < 10 ? projects[i % projects.length]._id : undefined;

      await Resource.create({
        resourceType: rd.type,
        resourceName: rd.name,
        availability: rd.util >= 90 ? 'Assigned' : rd.util >= 50 ? 'Assigned' : 'Available',
        assignedProject: assigned,
        utilizationPercent: rd.util,
      });
    }

    console.log('Creating documents...');
    const docTypes = [
      'Site Survey Report',
      'Design Drawing',
      'Customer Agreement',
      'Government Approval',
      'Installation Report',
      'Completion Certificate',
    ];

    for (let i = 0; i < 20; i++) {
      const project = projects[i % projects.length];
      await Document.create({
        projectId: project._id,
        documentType: docTypes[i % docTypes.length],
        uploadedBy: engineers[i % engineers.length]._id,
        fileName: `${docTypes[i % docTypes.length].replace(/\s/g, '_')}_${project.projectId}.pdf`,
        filePath: `/uploads/sample-doc-${i + 1}.pdf`,
        uploadedAt: new Date(),
      });
    }

    console.log('\n--- Seed Complete ---');
    console.log(`Users: ${users.length}`);
    console.log(`Projects: ${projects.length}`);
    console.log(`Tasks: ${tasks.length}`);
    console.log(`Milestones: 30`);
    console.log(`Resources: ${resourceData.length}`);
    console.log(`Documents: 20`);
    console.log(`Approvals: ${10 * APPROVAL_WORKFLOW.length}`);
    console.log('\nDefault login credentials:');
    console.log('  Super Admin: admin@naturetek.com / Admin@123');
    console.log('  Project Manager: rajesh.patil@naturetek.com / Manager@123');
    console.log('  Site Engineer: vivek.kulkarni@naturetek.com / Engineer@123');

    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
};

seed();
