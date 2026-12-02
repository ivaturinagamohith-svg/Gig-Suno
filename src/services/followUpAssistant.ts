import { ComplaintRecord } from '../types';

const valueOrPrompt = (value: string | undefined, prompt: string) => value?.trim() || prompt;

export class FollowUpAssistant {
  public static generateAdditionalInfoResponse(
    complaint: ComplaintRecord,
    requestedInfoPrompt: string,
    providedDetails: string,
  ): string {
    const today = new Date().toISOString().slice(0, 10);
    const ticketId = complaint.tracking?.ticketId || '[Enter platform ticket ID, if available]';

    return `To: ${complaint.platform} Support
Date: ${today}
Platform ticket: ${ticketId}
GigSuno case reference: ${complaint.id}
Order / reference: ${valueOrPrompt(complaint.orderId, '[Not provided]')}

Subject: Response to request for additional information

Hello,

I am responding to the following request regarding my grievance:

${requestedInfoPrompt.trim()}

My response:
${providedDetails.trim()}

Please confirm receipt and let me know if further information is required. I will attach any supporting files separately through the platform's verified support channel.

Regards,
${complaint.workerName}
${complaint.workerRole}, ${complaint.platform}`;
  }

  public static generateReconsiderationRequest(
    complaint: ComplaintRecord,
    rejectionReason: string,
    reconsiderationGrounds: string,
  ): string {
    const today = new Date().toISOString().slice(0, 10);
    const ticketId = complaint.tracking?.ticketId || '[Enter platform ticket ID, if available]';

    return `To: ${complaint.platform} Support
Date: ${today}
Platform ticket: ${ticketId}
GigSuno case reference: ${complaint.id}
Order / reference: ${valueOrPrompt(complaint.orderId, '[Not provided]')}

Subject: Request to review grievance decision

Hello,

I would like to request a review of the decision communicated about my grievance.

Reason provided by support:
${rejectionReason.trim()}

My explanation and grounds for review:
${reconsiderationGrounds.trim()}

Please review the information and evidence I provide through your verified support channel and share the outcome in writing.

Regards,
${complaint.workerName}
${complaint.workerRole}, ${complaint.platform}`;
  }

  public static generateFollowUpChaser(
    complaint: ComplaintRecord,
    daysOverdue: number,
  ): string {
    const today = new Date().toISOString().slice(0, 10);
    const ticketId = complaint.tracking?.ticketId || '[Enter platform ticket ID, if available]';
    const submissionDate = complaint.tracking?.submissionDate || '[Enter submission date, if known]';

    return `To: ${complaint.platform} Support
Date: ${today}
Platform ticket: ${ticketId}
GigSuno case reference: ${complaint.id}
Order / reference: ${valueOrPrompt(complaint.orderId, '[Not provided]')}

Subject: Request for an update on my grievance

Hello,

I am following up on the grievance I submitted on ${submissionDate} concerning ${complaint.category} and ${valueOrPrompt(complaint.disputedAmount, '[amount not provided]')}.
${daysOverdue > 0 ? `It has been ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} since I expected an update.` : ''}

Could you please share the current status and any further information needed from me?

Regards,
${complaint.workerName}
${complaint.workerRole}, ${complaint.platform}`;
  }
}
