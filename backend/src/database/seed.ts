import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './connection';
import { User, Package, Router } from './models';

async function seed() {
  try {
    console.log('🌱 Starting database seeding...');
    
    await connectDatabase();

    // Clear existing data (optional - be careful in production!)
    console.log('🗑️  Clearing existing data...');
    await User.deleteMany({});
    await Package.deleteMany({});
    await Router.deleteMany({});

    // Create admin user
    console.log('👤 Creating admin user...');
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    const admin = await User.create({
      username: 'admin',
      email: 'admin@example.com',
      phoneNumber: '254700000000',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      balance: 0,
      isActive: true
    });
    console.log('✅ Admin user created:', admin.username);

    // Create test user
    console.log('👤 Creating test user...');
    const testPasswordHash = await bcrypt.hash('test123', 10);
    const testUser = await User.create({
      username: 'testuser',
      email: 'test@example.com',
      phoneNumber: '254712345678',
      passwordHash: testPasswordHash,
      role: 'USER',
      balance: 50000, // 500 KES
      isActive: true
    });
    console.log('✅ Test user created:', testUser.username);

    // Create packages
    console.log('📦 Creating packages...');
    const packages = await Package.insertMany([
      {
        name: 'Starter - 1 Hour',
        description: '1 hour of high-speed internet, 1GB data',
        durationHours: 1,
        priceKes: 2000, // 20 KES
        dataLimitMb: 1024,
        uploadSpeedKbps: 512,
        downloadSpeedKbps: 2048,
        burstUploadKbps: 1024,
        burstDownloadKbps: 4096,
        priority: 8,
        isActive: true
      },
      {
        name: 'Daily - 24 Hours',
        description: '24 hours of unlimited internet access',
        durationHours: 24,
        priceKes: 5000, // 50 KES
        dataLimitMb: null, // unlimited
        uploadSpeedKbps: 1024,
        downloadSpeedKbps: 5120,
        burstUploadKbps: 2048,
        burstDownloadKbps: 10240,
        priority: 6,
        isActive: true
      },
      {
        name: 'Weekly - 7 Days',
        description: '7 days of unlimited high-speed internet',
        durationHours: 168, // 7 * 24
        priceKes: 30000, // 300 KES
        dataLimitMb: null,
        uploadSpeedKbps: 2048,
        downloadSpeedKbps: 10240,
        burstUploadKbps: 4096,
        burstDownloadKbps: 20480,
        priority: 4,
        isActive: true
      },
      {
        name: 'Monthly - 30 Days',
        description: '30 days of premium unlimited internet',
        durationHours: 720, // 30 * 24
        priceKes: 100000, // 1000 KES
        dataLimitMb: null,
        uploadSpeedKbps: 5120,
        downloadSpeedKbps: 20480,
        burstUploadKbps: 10240,
        burstDownloadKbps: 40960,
        priority: 2,
        isActive: true
      },
      {
        name: 'Night Owl - 12 Hours',
        description: '12 hours night package (8PM-8AM), 5GB data',
        durationHours: 12,
        priceKes: 3000, // 30 KES
        dataLimitMb: 5120,
        uploadSpeedKbps: 1024,
        downloadSpeedKbps: 5120,
        burstUploadKbps: 2048,
        burstDownloadKbps: 10240,
        priority: 7,
        isActive: true
      }
    ]);
    console.log(`✅ Created ${packages.length} packages`);

    // Create default router
    console.log('🌐 Creating default router...');
    const router = await Router.create({
      name: 'Main MikroTik Router',
      ipAddress: '192.168.1.1',
      sharedSecret: 'testing123',
      location: 'Main Office',
      isActive: true,
      coaPort: 1700
    });
    console.log('✅ Router created:', router.name);

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📝 Credentials:');
    console.log('Admin - Username: admin, Password: admin123');
    console.log('Test User - Username: testuser, Password: test123');
    console.log('\n📦 Packages created:', packages.length);
    console.log('🌐 Routers created: 1');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  } finally {
    await disconnectDatabase();
  }
}

seed();
