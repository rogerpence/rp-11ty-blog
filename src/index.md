---
layout: base.njk
title: rp
---

<article>
{% for posts in collections.posts %}
    <a href="/posts/{{posts.data.slug}}">{{posts.data.title}}</a>
{% endfor %}
</article>      

