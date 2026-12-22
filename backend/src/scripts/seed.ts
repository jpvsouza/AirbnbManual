import { connectDatabase, disconnectDatabase } from '../config/database';
import { Tenant } from '../models/Tenant';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { AuditLog } from '../models/AuditLog';
import { hashPassword } from '../modules/auth/auth.service';
import { DEFAULT_ROLE_PERMISSIONS } from '../modules/rbac/permissions';

async function seed() {
  await connectDatabase();
  console.log('🌱 Seeding StayGuide database...');

  // 1. Superadmin user (no tenantId)
  const superEmail = 'superadmin@stayguide.app';
  let superadmin = await User.findOne({ email: superEmail });
  if (!superadmin) {
    superadmin = await User.create({
      name: 'Superadmin Plataforma',
      email: superEmail,
      passwordHash: await hashPassword('SuperAdmin@2026'),
      role: 'superadmin',
      tenantId: null,
      permissions: DEFAULT_ROLE_PERMISSIONS.superadmin,
    });
    console.log('✅ Created superadmin:', superEmail);
  }

  // 2. Tenant 1: Litoral Stay Collection
  let tenant1 = await Tenant.findOne({ slug: 'litoral-stay' });
  if (!tenant1) {
    tenant1 = await Tenant.create({
      name: 'Litoral Stay Collection',
      slug: 'litoral-stay',
      status: 'active',
      plan: 'pro',
      subscriptionStatus: 'active',
      storageBytesUsed: 18_420_000,
      branding: {
        displayName: 'Litoral Stay Collection',
        primaryColor: '#0F766E',
        accentColor: '#F59E0B',
        defaultWhatsapp: '+5548999887766',
        footerText: 'Atendimento diário das 08h às 22h · Litoral Stay',
      },
    });
    console.log('✅ Created tenant:', tenant1.name);
  }

  const host1Email = 'anfitriao@litoralstay.com.br';
  if (!(await User.exists({ email: host1Email }))) {
    await User.create({
      name: 'Marina Duarte',
      email: host1Email,
      passwordHash: await hashPassword('Host@2026'),
      role: 'admin',
      tenantId: tenant1._id,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
    });
    console.log('✅ Created host admin:', host1Email);
  }

  // 3. Tenant 2: Serra Boutique Hospedagens
  let tenant2 = await Tenant.findOne({ slug: 'serra-boutique' });
  if (!tenant2) {
    tenant2 = await Tenant.create({
      name: 'Serra Boutique Hospedagens',
      slug: 'serra-boutique',
      status: 'active',
      plan: 'starter',
      subscriptionStatus: 'trialing',
      storageBytesUsed: 6_250_000,
      branding: {
        displayName: 'Serra Boutique',
        primaryColor: '#1E3A5F',
        accentColor: '#D97706',
        defaultWhatsapp: '+5554991234567',
        footerText: 'Experiências exclusivas na Serra Gaúcha',
      },
    });
    console.log('✅ Created tenant:', tenant2.name);
  }

  const host2Email = 'contato@serraboutique.com.br';
  if (!(await User.exists({ email: host2Email }))) {
    await User.create({
      name: 'Rafael Monteiro',
      email: host2Email,
      passwordHash: await hashPassword('Host@2026'),
      role: 'admin',
      tenantId: tenant2._id,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
    });
  }

  // 4. Demo Property 1: Casa Vista Mar (Florianópolis)
  if (!(await Property.exists({ slug: 'casa-vista-mar' }))) {
    await Property.create({
      tenantId: tenant1._id,
      slug: 'casa-vista-mar',
      title: 'Casa Vista Mar · Jurerê',
      subtitle: 'Suíte panorâmica a 120m da praia com piscina aquecida',
      welcomeMessage:
        'Seja muito bem-vindo(a)! Preparamos este guia digital para que sua estadia seja leve, prática e inesquecível. Tudo o que você precisa está nos cartões abaixo.',
      coverImageUrl:
        'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=1200&q=80',
      galleryUrls: [],
      address: {
        street: 'Rua das Algas',
        number: '420',
        complement: 'Casa 02',
        neighborhood: 'Jurerê Internacional',
        city: 'Florianópolis',
        state: 'SC',
        zipCode: '88053-500',
        country: 'Brasil',
        formatted: 'Rua das Algas, 420 - Casa 02, Jurerê Internacional, Florianópolis - SC, 88053-500',
      },
      coordinates: { lat: -27.4384, lng: -48.4988 },
      checkIn: {
        time: '15:00',
        accessType: 'smartlock',
        accessCode: '4829#',
        instructions:
          'O acesso é 100% autônomo pela fechadura eletrônica da porta principal. Digite a senha seguida de #.',
        steps: [
          'Estacione na vaga coberta nº 02 ao lado do jardim.',
          'Toque no painel da fechadura digital para acender os números.',
          'Digite o código 4829# e aguarde o sinal sonoro para girar a maçaneta.',
          'O cartão do ar-condicionado está no suporte ao lado da entrada.',
        ],
      },
      checkOut: {
        time: '11:00',
        instructions:
          'Ao sair, basta fechar a porta principal — ela trava automaticamente após 10 segundos.',
        checklist: [
          'Desligar aparelhos de ar-condicionado e luzes',
          'Fechar janelas e portas da varanda',
          'Depositar o lixo orgânico e reciclável na lixeira externa',
          'Deixar toalhas usadas no cesto do banheiro',
          'Conferir carregadores e documentos antes de sair',
        ],
      },
      wifi: {
        ssid: 'CasaVistaMar_5G',
        password: 'Jurere2026#Mar',
        encryption: 'WPA',
        notes: 'Fibra ótica 600 Mbps com repetidor mesh na área da piscina.',
      },
      houseRules: [
        {
          id: 'rule-1',
          category: 'quiet_hours',
          title: 'Horário de silêncio das 22h às 08h',
          description: 'Respeite a vizinhança mantendo o som ambiente moderado após as 22h.',
          allowed: false,
        },
        {
          id: 'rule-2',
          category: 'smoking',
          title: 'Proibido fumar nas áreas internas',
          description: 'Permitido apenas no deck externo utilizando o cinzeiro disponível.',
          allowed: false,
        },
        {
          id: 'rule-3',
          category: 'pets',
          title: 'Pets de pequeno porte são bem-vindos',
          description: 'Avise com antecedência para disponibilizarmos potinhos e tapete.',
          allowed: true,
        },
        {
          id: 'rule-4',
          category: 'parking',
          title: '2 vagas privativas inclusas',
          description: 'Vagas cobertas com tomada 220V disponível mediante aviso prévio.',
          allowed: true,
        },
        {
          id: 'rule-5',
          category: 'trash',
          title: 'Coleta seletiva às segundas, quartas e sextas',
          description: 'Use as lixeiras identificadas na lateral do portão.',
          allowed: true,
        },
      ],
      whatsappNumber: '+5548999887766',
      recommendations: [
        {
          id: 'rec-1',
          category: 'restaurant',
          name: 'Ostradamus & Frutos do Mar',
          description: 'Culinária açoriana premiada com ostras frescas e vista para o pôr do sol.',
          imageUrl:
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80',
          googleMapsUrl: 'https://maps.google.com/?q=Jurere+Internacional+Florianopolis+restaurante',
          distance: '6 min de carro',
        },
        {
          id: 'rec-2',
          category: 'cafe',
          name: 'Padaria Artesanal Brisa',
          description: 'Pães de fermentação natural, café especial e açaí orgânico a partir das 7h.',
          imageUrl:
            'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
          googleMapsUrl: 'https://maps.google.com/?q=Jurere+Open+Shopping+cafe',
          distance: '4 min a pé',
        },
        {
          id: 'rec-3',
          category: 'market',
          name: 'Supermercado Imperatriz Gourmet',
          description: 'Mercado completo com adega, padaria e hortifrúti selecionado.',
          googleMapsUrl: 'https://maps.google.com/?q=Imperatriz+Jurere+Florianopolis',
          distance: '5 min de carro',
        },
        {
          id: 'rec-4',
          category: 'pharmacy',
          name: 'Farmácia Raia 24h',
          description: 'Atendimento 24 horas e entrega rápida no endereço da casa.',
          googleMapsUrl: 'https://maps.google.com/?q=Droga+Raia+Jurere+Florianopolis',
          distance: '5 min de carro',
        },
        {
          id: 'rec-5',
          category: 'tour',
          name: 'Trilha da Praia do Forte & Fortaleza',
          description: 'Caminhada leve com mirante incrível para a baía norte.',
          imageUrl:
            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
          googleMapsUrl: 'https://maps.google.com/?q=Praia+do+Forte+Florianopolis',
          distance: '8 min de carro',
        },
      ],
      isPublished: true,
      viewCount: 148,
    });
    console.log('✅ Created property: casa-vista-mar');
  }

  // 5. Demo Property 2: Chalé Araucária (Gramado)
  if (!(await Property.exists({ slug: 'chale-araucaria-gramado' }))) {
    await Property.create({
      tenantId: tenant2._id,
      slug: 'chale-araucaria-gramado',
      title: 'Chalé Araucária · Gramado',
      subtitle: 'Refúgio aconchegante com lareira e banheira de imersão',
      welcomeMessage:
        'Bem-vindo ao Chalé Araucária! Aproveite o clima da serra, a lareira e nossas dicas locais selecionadas com carinho.',
      coverImageUrl:
        'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80',
      address: {
        street: 'Estrada do Caracol',
        number: '1180',
        neighborhood: 'Planalto',
        city: 'Gramado',
        state: 'RS',
        zipCode: '95670-000',
        country: 'Brasil',
        formatted: 'Estrada do Caracol, 1180 - Planalto, Gramado - RS, 95670-000',
      },
      coordinates: { lat: -29.3787, lng: -50.8764 },
      checkIn: {
        time: '14:00',
        accessType: 'lockbox',
        accessCode: '7310',
        instructions: 'O cofre de chaves fica fixado ao lado esquerdo da porta de madeira.',
        steps: [
          'Gire os números do cofre até 7310 e pressione a alavanca preta.',
          'Retire o molho de chaves e feche o cofre embaralhando o código.',
        ],
      },
      checkOut: {
        time: '11:00',
        checklist: [
          'Certificar-se de que a lareira está completamente apagada',
          'Devolver as chaves no cofre externo',
          'Desligar aquecedores e luzes',
        ],
      },
      wifi: {
        ssid: 'ChaleAraucaria_Fibra',
        password: 'SerraGaucha@26',
        encryption: 'WPA',
        notes: 'Sinal forte em todo o chalé e deck externo.',
      },
      houseRules: [
        {
          id: 'r-1',
          category: 'quiet_hours',
          title: 'Silêncio após as 22h',
          description: 'Preservamos a tranquilidade da mata nativa ao redor.',
          allowed: false,
        },
        {
          id: 'r-2',
          category: 'smoking',
          title: 'Não fumar dentro do chalé',
          description: 'Por segurança devido à estrutura em madeira.',
          allowed: false,
        },
      ],
      whatsappNumber: '+5554991234567',
      recommendations: [
        {
          id: 'rc-1',
          category: 'restaurant',
          name: 'Bistrô Fondue da Serra',
          description: 'Sequência tradicional de fondue suíço com carta de vinhos gaúchos.',
          googleMapsUrl: 'https://maps.google.com/?q=Gramado+RS+fondue',
          distance: '7 min de carro',
        },
      ],
      isPublished: true,
      viewCount: 89,
    });
    console.log('✅ Created property: chale-araucaria-gramado');
  }

  // 6. Initial audit log entry
  const existingAudit = await AuditLog.countDocuments();
  if (existingAudit === 0) {
    await AuditLog.create({
      actorId: superadmin._id,
      actorEmail: superadmin.email,
      actorRole: 'superadmin',
      action: 'platform.seeded',
      resource: 'system',
      metadata: { message: 'Ambiente inicial populado com tenants e guias de demonstração' },
    });
  }

  console.log('\n🎉 Seed complete!');
  console.log('----------------------------------------------');
  console.log('Superadmin : superadmin@stayguide.app / SuperAdmin@2026');
  console.log('Host Admin : anfitriao@litoralstay.com.br / Host@2026');
  console.log('Guest Guide: /g/casa-vista-mar');
  console.log('----------------------------------------------');

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
