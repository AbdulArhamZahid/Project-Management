import { Inngest } from "inngest";
import prisma from "../configs/prisma.js";
import sendEmail from "../configs/nodemailer.js";

export const inngest = new Inngest({ id: "project-management" });

const syncUserCreation = inngest.createFunction(
    { id: 'sync-user-from-clerk', triggers: { event: 'clerk/user.created' } },
    async ({ event }) => {
        const { data } = event
        await prisma.user.create({
            data: {
                id: data.id,
                email: data?.email_addresses[0]?.email_address,
                name: data?.first_name + " " + data?.last_name,
                image: data?.image_url,
            }
        })
    }
)

const syncUserDeletion = inngest.createFunction(
    { id: 'delete-user-from-clerk', triggers: { event: 'clerk/user.deleted' } },
    async ({ event }) => {
        const { data } = event
        await prisma.user.delete({
            where: {
                id: data.id
            }
        })
    }
)

const syncUserUpdation = inngest.createFunction(
    { id: 'update-user-from-clerk', triggers: { event: 'clerk/user.updated' } },
    async ({ event }) => {
        const { data } = event
        await prisma.user.update({
            where: {
                id: data.id,
            },
            data: {
                email: data?.email_addresses[0]?.email_address,
                name: data?.first_name + " " + data?.last_name,
                image: data?.image_url,
            }
        })
    }
)

const syncWorkspaceCreation = inngest.createFunction(
    { id: "sync-workspace-from-clerk", triggers: { event: "clerk/organization.created" } },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspace.create({
            data: {
                id: data.id,
                name: data.name,
                slug: data.slug,
                ownerId: data.created_by,
                image_url: data.image_url
            }
        })
        await prisma.workspaceMember.create({
            data: {
                userId: data.created_by,
                workspaceId: data.id,
                role: "ADMIN"
            }
        })
    }
)

const syncWorkspaceUpdation = inngest.createFunction(
    { id: "update-workspace-from-clerk", triggers: { event: "clerk/organization.updated" } },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspace.update({
            where: {
                id: data.id
            },
            data: {
                name: data.name,
                slug: data.slug,
                image_url: data.image_url
            }
        })
    }
)

const syncWorkspaceDeletion = inngest.createFunction(
    { id: "delete-workspace-from-clerk", triggers: { event: "clerk/organization.deleted" } },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspace.delete({
            where: { id: data.id }
        })
    }
)

const syncWorkspaceMemberCreation = inngest.createFunction(
    { id: "sync-workspace-member-from-clerk", triggers: { event: "clerk/organizationInvitation.accepted" } },
    async ({ event }) => {
        const { data } = event;
        await prisma.workspaceMember.create({
            data: {
                userId: data.user_id,
                workspaceId: data.organization_id,
                role: String(data.role_name).toUpperCase(),
            }
        })
    }
)

const sendTaskAssignmentEmail = inngest.createFunction(
    {
        id: "send-task-assignment-mail",
        triggers: { event: "app/task.assigned" }
    },
    async ({ event, step }) => {
        const { taskId, origin } = event.data

        const task = await prisma.task.findUnique({
            where: { id: taskId },
            include: { assignee: true, project: true }
        })
        await sendEmail({
            to: task.assignee.email,
            subject: `New Task Assignment in ${task.project.name}`,
            body: `
                < !DOCTYPE html>
            <html>
                <head>
                    <meta charset="UTF-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                </head>
                <body style="margin:0; padding:0; background-color:#f4f6f8; font-family:Arial, Helvetica, sans-serif;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f8; padding:32px 16px;">
                        <tr>
                            <td align="center">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e5e7eb;">

                                    <tr>
                                        <td style="background-color:#2563eb; padding:24px 32px;">
                                            <span style="color:#ffffff; font-size:20px; font-weight:bold;">Project Management</span>
                                        </td>
                                    </tr>

                                    <tr>
                                        <td style="padding:32px;">
                                            <p style="margin:0 0 8px; font-size:16px; color:#111827;">Hi ${task.assignee.name},</p>
                                            <p style="margin:0 0 24px; font-size:15px; color:#4b5563; line-height:1.6;">
                                                A new task has been assigned to you in <strong>${task.project.name}</strong>.
                                            </p>

                                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb; border:1px solid #e5e7eb; border-left:4px solid #2563eb; border-radius:8px;">
                                                <tr>
                                                    <td style="padding:16px 20px;">
                                                        <p style="margin:0 0 4px; font-size:12px; color:#6b7280; text-transform:uppercase; letter-spacing:0.5px;">Task</p>
                                                        <p style="margin:0 0 16px; font-size:17px; font-weight:bold; color:#111827;">${task.title}</p>
                                                        <p style="margin:0 0 4px; font-size:12px; color:#6b7280; text-transform:uppercase; letter-spacing:0.5px;">Due date</p>
                                                        <p style="margin:0; font-size:15px; color:#111827;">${new Date(task.due_date).toLocaleDateString()}</p>
                                                    </td>
                                                </tr>
                                            </table>

                                            <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;">
                                                <tr>
                                                    <td align="center" bgcolor="#2563eb" style="border-radius:8px;">
                                                        <a href="${origin}" style="display:inline-block; padding:12px 28px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:8px;">
                                                            View Task
                                                        </a>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>

                                    <tr>
                                        <td style="padding:20px 32px; background-color:#f9fafb; border-top:1px solid #e5e7eb;">
                                            <p style="margin:0; font-size:12px; color:#9ca3af; line-height:1.5;">
                                                You received this email because a task was assigned to you in Project Management. Please make sure to review it and complete it before due date.
                                            </p>
                                        </td>
                                    </tr>

                                </table>
                            </td>
                        </tr>
                    </table>
                </body>
            </html>
`
        })

        if (!new Date(task.due_date).toLocaleDateString() !== new Date().toDateString()) {
            await step.sleepUntil("wait-for-the-due-date", new Date(task.due_date));
            await step.run("check-if-task-is-completed", async (params) => {
                const task = await prisma.task.findUnique({
                    where: { id: taskId },
                    include: { assignee: true, project: true }
                })

                if (!task) return

                if (task.status !== "DONE") {
                    await step.run("send-task-remainder-email", async (params) => {
                        await sendEmail({
                            to: task.assignee.email,
                            subject: `Reminder: "${task.title}" is due today`,
                            body: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0; padding:0; background-color:#f4f6f8; font-family:Arial, Helvetica, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f8; padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background-color:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e5e7eb;">

          <tr>
            <td style="background-color:#d97706; padding:24px 32px;">
              <span style="color:#ffffff; font-size:20px; font-weight:bold;">Project Management</span>
            </td>
          </tr>

          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 8px; font-size:16px; color:#111827;">Hi ${task.assignee.name},</p>
              <p style="margin:0 0 24px; font-size:15px; color:#4b5563; line-height:1.6;">
                This is a reminder that your task in <strong>${task.project.name}</strong> is due today.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fffbeb; border:1px solid #fde68a; border-left:4px solid #d97706; border-radius:8px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <p style="margin:0 0 4px; font-size:12px; color:#92400e; text-transform:uppercase; letter-spacing:0.5px;">Task</p>
                    <p style="margin:0 0 16px; font-size:17px; font-weight:bold; color:#111827;">${task.title}</p>
                    <p style="margin:0 0 4px; font-size:12px; color:#92400e; text-transform:uppercase; letter-spacing:0.5px;">Due date</p>
                    <p style="margin:0; font-size:15px; font-weight:bold; color:#b45309;">${new Date(task.due_date).toLocaleDateString()}</p>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;">
                <tr>
                  <td align="center" bgcolor="#d97706" style="border-radius:8px;">
                    <a href="${origin}" style="display:inline-block; padding:12px 28px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:8px;">
                      View Task
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px; background-color:#f9fafb; border-top:1px solid #e5e7eb;">
              <p style="margin:0; font-size:12px; color:#9ca3af; line-height:1.5;">
                You received this email reminder because a task assigned to you in Project Management is due today. PLease make sure to review and complete it before due date.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
                        })
                    })
                }
            })
        }
    }
)

export const functions = [
    syncUserCreation,
    syncUserDeletion,
    syncUserUpdation,
    syncWorkspaceCreation,
    syncWorkspaceUpdation,
    syncWorkspaceDeletion,
    syncWorkspaceMemberCreation,
    sendTaskAssignmentEmail
];