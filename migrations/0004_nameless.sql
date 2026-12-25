-- A name that is not known is empty from now on. It was 'Player' before, which somebody can really be called. Who is wiped here by mistake gets the name
-- back at the next sign-in.
update "user" set "name" = '' where "name" = 'Player';
