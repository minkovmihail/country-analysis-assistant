import { Pipe, PipeTransform } from '@angular/core';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

@Pipe({
  name: 'markdown',
  standalone: true,
})
export class MarkdownPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';

    const html = marked.parse(value, {
      async: false,
      gfm: true,
      breaks: true,
    });

    return DOMPurify.sanitize(html);
  }
}