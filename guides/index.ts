import linear from "./linear.json";
import linearCreateFindTeam from "./linear-create-find-team.json";
import linearFindTeam from "./linear-find-team.json";
import linkedin from "./linkedin.json";
import linkedinPostCustomers from "./linkedin-post-customers.json";
import notion from "./notion.json";
import slack from "./slack.json";
import slackSearchCustomers from "./slack-search-customers.json";
import slackSearchSendCustomers from "./slack-search-send-customers.json";
import swiggy from "./swiggy.json";
import swiggyOrderFood from "./swiggy-order-food-customers.json";
import whatsapp from "./whatsapp.json";
import whatsappSendCustomers from "./whatsapp-send-customers.json";

/** Pages shipped with the code. They come first on the home page, in this order, and no live run can replace them. */
export const pages: unknown[] = [
  slack,
  slackSearchSendCustomers,
  slackSearchCustomers,
  whatsapp,
  whatsappSendCustomers,
  linkedin,
  linkedinPostCustomers,
  notion,
  linear,
  linearCreateFindTeam,
  linearFindTeam,
  swiggy,
  swiggyOrderFood,
];
