import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown } from '@ng-icons/lucide';
import { Reveal } from '../reveal';

type Faq = {
  question: string;
  answer: string;
};

@Component({
  selector: 'vel-landing-faq',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    NgIcon,
    Reveal,
  ],
  viewProviders: [provideIcons({ lucideChevronDown })],
  templateUrl: './landing-faq.html',
  styleUrl: './landing-faq.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFaq {
  protected readonly faqs: readonly Faq[] = [
    {
      question: 'Is Velocity ready to use?',
      answer:
        'It’s in active development. The core — issues, teams, workspaces, sprints, projects, board and list views, comments, notifications — works today. Things will change, and some of them will change quickly.',
    },
    {
      question: 'Do I have to use sprints?',
      answer:
        'No. Sprints and projects are both optional — an issue only needs a team. Board and list views work the same whether or not you plan in sprints.',
    },
    {
      question: 'Do I need to invite my whole team?',
      answer:
        'No. Start a workspace on your own and add people when it’s useful. Members can be admins or regular members.',
    },
    {
      question: 'Can I customize statuses and priorities?',
      answer:
        'Yes. Statuses, priorities, and tags are all defined per workspace in settings, including their colors and order.',
    },
  ];
}
