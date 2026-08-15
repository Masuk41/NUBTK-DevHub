import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';
import Mentor from './models/Mentor.js';
import Event from './models/Event.js';
import Project from './models/Project.js';
import Announcement from './models/Announcement.js';
import ForumPost from './models/ForumPost.js';

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Mentor.deleteMany({});
    await Event.deleteMany({});
    await Project.deleteMany({});
    await Announcement.deleteMany({});
    await ForumPost.deleteMany({});

    console.log('Cleared existing data');

    // Create users
    const usersData = [
      {
        username: 'tanvir',
        email: 'tanvir@nubtk.edu',
        password: '123',
        fullName: 'Tanvir Ahmed',
        role: 'mentor',
        skills: ['React', 'Git', 'UI/UX'],
        bio: 'Senior web developer and mentor',
        avatar: 'Tanvir+Ahmed',
        color: '6366f1',
        status: 'Active',
        points: 320,
        eventsAttended: 8,
        projectsDone: 5,
        badges: ['Top Mentor'],
      },
      {
        username: 'saba',
        email: 'saba@nubtk.edu',
        password: '123',
        fullName: 'Saba Islam',
        role: 'mentor',
        skills: ['Node.js', 'TypeScript'],
        bio: 'Backend enthusiast',
        avatar: 'Saba+Islam',
        color: 'ec4899',
        status: 'Active',
        points: 285,
        eventsAttended: 7,
        projectsDone: 3,
        badges: ['Workshop Champion'],
      },
      {
        username: 'rifat',
        email: 'rifat@nubtk.edu',
        password: '123',
        fullName: 'Rifat Hasan',
        role: 'member',
        skills: ['HTML', 'CSS', 'JavaScript'],
        bio: 'Learning frontend',
        avatar: 'Rifat+Hasan',
        color: '06b6d4',
        status: 'Active',
        points: 240,
        eventsAttended: 5,
        projectsDone: 4,
        badges: [],
      },
      {
        username: 'nusrat',
        email: 'nusrat@nubtk.edu',
        password: '123',
        fullName: 'Nusrat Jahan',
        role: 'president',
        skills: ['React', 'Next.js', 'Python'],
        bio: 'Club president',
        avatar: 'Nusrat+Jahan',
        color: 'f59e0b',
        status: 'Active',
        points: 540,
        eventsAttended: 12,
        projectsDone: 7,
        badges: ['President', 'Top Contributor'],
      },
      {
        username: 'shakib',
        email: 'shakib@nubtk.edu',
        password: '123',
        fullName: 'Shakib Rahman',
        role: 'alumni',
        skills: ['Vue', 'Docker'],
        bio: 'Alumni member',
        avatar: 'Shakib+Rahman',
        color: '6b7280',
        status: 'Alumni',
        points: 150,
        eventsAttended: 3,
        projectsDone: 2,
        badges: [],
      },
      {
        username: 'farhana',
        email: 'farhana@nubtk.edu',
        password: '123',
        fullName: 'Farhana Akter',
        role: 'member',
        skills: ['CSS', 'Figma'],
        bio: 'UI/UX designer',
        avatar: 'Farhana+Akter',
        color: '10b981',
        status: 'Active',
        points: 180,
        eventsAttended: 4,
        projectsDone: 2,
        badges: [],
      },
    ];

    const users = await User.create(usersData);
    console.log(`Created ${users.length} users`);

    // Create mentors
    const mentorIds = users.filter(u => u.role === 'mentor').map(u => u._id);
    const mentorData = [
      {
        userId: mentorIds[0],
        skills: ['React', 'Git', 'UI/UX'],
        availability: '5 hrs/week',
        maxMentees: 3,
        currentMentees: [],
        rating: 4.9,
        reviews: 32,
      },
      {
        userId: mentorIds[1],
        skills: ['Node.js', 'TypeScript'],
        availability: '3 hrs/week',
        maxMentees: 2,
        currentMentees: [],
        rating: 4.7,
        reviews: 18,
      },
    ];

    const mentors = await Mentor.create(mentorData);
    console.log(`Created ${mentors.length} mentors`);

    // Create events
    const eventData = [
      {
        title: 'NUBTK Hackathon 2026',
        date: new Date('2026-05-22'),
        time: '9:00 AM - 6:00 PM',
        venue: 'Main Auditorium',
        description: '48-hour coding challenge.',
        rsvpCount: 45,
        attendees: [],
        color: 'red',
        createdBy: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
      {
        title: 'React Workshop',
        date: new Date('2026-05-26'),
        time: '3:00 PM - 5:00 PM',
        venue: 'Lab B',
        description: 'Deep dive into React.',
        rsvpCount: 30,
        attendees: [],
        color: 'blue',
        createdBy: users.find(u => u.fullName === 'Tanvir Ahmed')._id,
      },
      {
        title: 'AI in Web Dev Lecture',
        date: new Date('2026-06-04'),
        time: '2:00 PM - 4:00 PM',
        venue: 'Online',
        description: 'Guest lecture.',
        rsvpCount: 60,
        attendees: [],
        color: 'green',
        createdBy: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
    ];

    const events = await Event.create(eventData);
    console.log(`Created ${events.length} events`);

    // Create projects
    const projectData = [
      {
        title: 'Bangladesh Tourism Guide',
        description: 'A travel guide web app',
        techStack: ['React', 'Tailwind', 'Firebase'],
        github: '#',
        demo: '#',
        status: 'In Progress',
        team: [users.find(u => u.fullName === 'Tanvir Ahmed')._id, users.find(u => u.fullName === 'Saba Islam')._id],
        rating: 4.5,
        votes: 12,
        createdBy: users.find(u => u.fullName === 'Tanvir Ahmed')._id,
      },
      {
        title: 'Club Website v2',
        description: 'Official NUBTK club site',
        techStack: ['Next.js', 'Prisma'],
        github: '#',
        demo: '#',
        status: 'Completed',
        team: [users.find(u => u.fullName === 'Nusrat Jahan')._id],
        rating: 4.8,
        votes: 24,
        createdBy: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
      {
        title: 'Dev Blog Platform',
        description: 'MDX blog for members',
        techStack: ['Astro', 'Tailwind'],
        github: '#',
        demo: '',
        status: 'Planning',
        team: [],
        rating: 0,
        votes: 0,
        createdBy: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
    ];

    const projects = await Project.create(projectData);
    console.log(`Created ${projects.length} projects`);

    // Create announcements
    const announcementData = [
      {
        title: 'Hackathon Registration Closes Tomorrow!',
        body: 'Only 15 spots left. Sign up now.',
        priority: 'Urgent',
        author: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
      {
        title: 'New Mentorship Program',
        body: 'Tanvir Ahmed and Saba Islam are now mentors.',
        priority: 'Important',
        author: users.find(u => u.fullName === 'Nusrat Jahan')._id,
      },
      {
        title: 'Weekly Code Review Friday',
        body: 'Every Friday at 4 PM. All levels welcome.',
        priority: 'Normal',
        author: users.find(u => u.fullName === 'Tanvir Ahmed')._id,
      },
    ];

    const announcements = await Announcement.create(announcementData);
    console.log(`Created ${announcements.length} announcements`);

    // Create forum posts
    const forumData = [
      {
        title: 'Best way to learn React in 2026?',
        tag: 'Q&A',
        content: "I'm new to React. Which resources do you recommend?",
        author: users.find(u => u.fullName === 'Rifat Hasan')._id,
        upvotes: 34,
        replies: [],
        upvoters: [],
      },
      {
        title: 'Portfolio review request',
        tag: 'Discussion',
        content: 'Please review my portfolio site.',
        author: users.find(u => u.fullName === 'Farhana Akter')._id,
        upvotes: 27,
        replies: [],
        upvoters: [],
      },
    ];

    const forumPosts = await ForumPost.create(forumData);
    console.log(`Created ${forumPosts.length} forum posts`);

    console.log('\n✓ Database seeding completed successfully!');
    await mongoose.connection.close();
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
};

seedData();
